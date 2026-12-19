import Connection from '../models/connection.model.js'
import UserProfile from '../models/userProfile.model.js'
import { firestore } from '../config/firebase.js'
import { FieldValue } from 'firebase-admin/firestore'
import { AppError } from '../utils/AppError.js'
import { createNotificationSafely } from './notification.service.js'

const publicProfileFields = [
  'firebaseUid',
  'name',
  'age',
  'occupation',
  'city',
  'preferredLocations',
  'budgetMin',
  'budgetMax',
  'photoUrl',
]

export function createPairKey(uidA, uidB) {
  return [uidA, uidB].sort().join('_')
}

function assertActiveProfile(profile, owner) {
  if (profile.availabilityStatus !== 'active') {
    const message = owner === 'sender'
      ? 'Your profile must be active to send connection requests'
      : 'The recipient profile is not active'
    throw new AppError(409, message)
  }
}

function assertNoExistingRequest(connection, senderUid, receiverUid) {
  if (!connection) {
    return
  }

  if (connection.status === 'pending') {
    if (connection.senderUid === receiverUid && connection.receiverUid === senderUid) {
      throw new AppError(
        409,
        'An incoming request already exists. Accept it from your incoming requests.',
      )
    }
    throw new AppError(409, 'A pending connection request already exists')
  }

  if (connection.status === 'accepted') {
    throw new AppError(409, 'You are already connected')
  }

  if (connection.status === 'cancelled') {
    return
  }

  throw new AppError(409, 'A request already exists for this pair and cannot be sent again')
}

export async function sendConnectionRequest(senderUid, receiverUid) {
  if (senderUid === receiverUid) {
    throw new AppError(400, 'You cannot send a connection request to yourself')
  }

  const [senderProfile, receiverProfile] = await Promise.all([
    UserProfile.findOne({ firebaseUid: senderUid }),
    UserProfile.findOne({ firebaseUid: receiverUid }),
  ])

  if (!senderProfile || !receiverProfile) {
    throw new AppError(404, 'Both users must have a profile before connecting')
  }
  assertActiveProfile(senderProfile, 'sender')
  assertActiveProfile(receiverProfile, 'receiver')

  const pairKey = createPairKey(senderUid, receiverUid)
  const existingConnection = await Connection.findOne({ pairKey })
  assertNoExistingRequest(existingConnection, senderUid, receiverUid)

  try {
    let saved
    if (existingConnection?.status === 'cancelled') {
      saved = await Connection.findOneAndUpdate(
        {
          _id: existingConnection._id,
          status: 'cancelled',
        },
        {
          $set: {
            senderUid,
            receiverUid,
            status: 'pending',
          },
        },
        { new: true, runValidators: true },
      )
      if (!saved) {
        throw new AppError(409, 'A pending connection request already exists')
      }
    } else {
      const connection = new Connection({
        senderUid,
        receiverUid,
        pairKey,
        status: 'pending',
      })
      saved = await connection.save()
    }

    await createNotificationSafely({
      recipientUid: receiverUid,
      actorUid: senderUid,
      actorName: senderProfile.name,
      type: 'connection_request',
      message: `${senderProfile.name} sent you a connection request.`,
      link: '/requests',
    })
    return saved
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(409, 'A connection request already exists for this pair')
    }
    throw error
  }
}

function toPublicProfile(profile) {
  return {
    userId: profile.firebaseUid,
    name: profile.name,
    age: profile.age,
    occupation: profile.occupation,
    city: profile.city,
    preferredLocations: profile.preferredLocations,
    budgetMin: profile.budgetMin,
    budgetMax: profile.budgetMax,
    photoUrl: profile.photoUrl ?? null,
  }
}

async function listRequests(firebaseUid, direction, page, limit) {
  const uidField = direction === 'incoming' ? 'receiverUid' : 'senderUid'
  const otherUidField = direction === 'incoming' ? 'senderUid' : 'receiverUid'
  const filter = {
    [uidField]: firebaseUid,
    status: 'pending',
  }
  const skip = (page - 1) * limit

  const [connections, total] = await Promise.all([
    Connection.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Connection.countDocuments(filter),
  ])

  const otherUids = [...new Set(connections.map((connection) => connection[otherUidField]))]
  const profiles = otherUids.length === 0
    ? []
    : await UserProfile.find({ firebaseUid: { $in: otherUids } })
      .select(publicProfileFields.join(' '))
      .lean()
  const profilesByUid = new Map(profiles.map((profile) => [profile.firebaseUid, profile]))

  const requests = connections.flatMap((connection) => {
    const profile = profilesByUid.get(connection[otherUidField])
    if (!profile) {
      return []
    }

    return [{
      connectionId: connection._id.toString(),
      status: connection.status,
      createdAt: connection.createdAt,
      user: toPublicProfile(profile),
    }]
  })

  return {
    requests,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}

export function getIncomingRequests(firebaseUid, page, limit) {
  return listRequests(firebaseUid, 'incoming', page, limit)
}

export function getOutgoingRequests(firebaseUid, page, limit) {
  return listRequests(firebaseUid, 'outgoing', page, limit)
}

export async function cancelConnectionRequest(firebaseUid, connectionId) {
  const connection = await Connection.findById(connectionId)
  if (!connection) {
    throw new AppError(404, 'Connection request not found')
  }
  if (connection.senderUid !== firebaseUid) {
    throw new AppError(403, 'Only the sender can cancel this request')
  }
  if (connection.status !== 'pending') {
    throw new AppError(409, 'Only pending requests can be cancelled')
  }

  const cancelledConnection = await Connection.findOneAndUpdate(
    {
      _id: connectionId,
      senderUid: firebaseUid,
      status: 'pending',
    },
    { $set: { status: 'cancelled' } },
    { new: true, runValidators: true },
  )

  if (!cancelledConnection) {
    throw new AppError(409, 'The request is no longer pending')
  }

  return {
    connectionId: cancelledConnection._id.toString(),
    status: cancelledConnection.status,
    createdAt: cancelledConnection.createdAt,
  }
}

function assertConversationMatches(data, connection) {
  const participants = data?.participants
  const expectedParticipants = new Set([connection.senderUid, connection.receiverUid])

  if (
    !data
    || data.connectionId !== connection._id.toString()
    || !Array.isArray(participants)
    || participants.length !== expectedParticipants.size
    || new Set(participants).size !== expectedParticipants.size
    || participants.some((participant) => !expectedParticipants.has(participant))
  ) {
    throw new AppError(409, 'The existing conversation does not match this connection')
  }
}

async function ensureConversation(connection) {
  const connectionId = connection._id.toString()
  const conversationRef = firestore.collection('conversations').doc(connectionId)

  await firestore.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(conversationRef)

    if (snapshot.exists) {
      assertConversationMatches(snapshot.data(), connection)
      return
    }

    transaction.create(conversationRef, {
      participants: [connection.senderUid, connection.receiverUid],
      connectionId,
      createdAt: FieldValue.serverTimestamp(),
      lastMessage: null,
      lastMessageAt: null,
    })
  })
}

async function getActiveProfilesForAcceptance(connection) {
  const [senderProfile, receiverProfile] = await Promise.all([
    UserProfile.findOne({ firebaseUid: connection.senderUid }),
    UserProfile.findOne({ firebaseUid: connection.receiverUid }),
  ])

  if (!senderProfile || !receiverProfile) {
    throw new AppError(404, 'Both users must have a profile to accept this request')
  }
  if (
    senderProfile.availabilityStatus !== 'active'
    || receiverProfile.availabilityStatus !== 'active'
  ) {
    throw new AppError(409, 'Both profiles must be active to accept this request')
  }
  return { senderProfile, receiverProfile }
}

export async function acceptConnectionRequest(firebaseUid, connectionId) {
  let connection = await Connection.findById(connectionId)
  if (!connection) {
    throw new AppError(404, 'Connection request not found')
  }
  if (connection.receiverUid !== firebaseUid) {
    throw new AppError(403, 'Only the recipient can accept this request')
  }

  const deterministicConversationId = connection._id.toString()
  let transitionedToAccepted = false
  let receiverName = 'Your match'

  if (connection.status === 'pending') {
    const { receiverProfile } = await getActiveProfilesForAcceptance(connection)
    receiverName = receiverProfile?.name || 'Your match'

    const acceptedConnection = await Connection.findOneAndUpdate(
      {
        _id: connectionId,
        receiverUid: firebaseUid,
        status: 'pending',
      },
      {
        $set: {
          status: 'accepted',
          conversationId: deterministicConversationId,
        },
      },
      { new: true, runValidators: true },
    )

    transitionedToAccepted = Boolean(acceptedConnection)
    connection = acceptedConnection ?? await Connection.findById(connectionId)
    if (!connection || connection.status !== 'accepted') {
      throw new AppError(409, 'Only pending requests can be accepted')
    }
  } else if (connection.status !== 'accepted') {
    throw new AppError(409, 'Only pending requests can be accepted')
  }

  if (connection.conversationId && connection.conversationId !== deterministicConversationId) {
    throw new AppError(409, 'The accepted connection has an unexpected conversation ID')
  }

  if (!connection.conversationId) {
    const preparedConnection = await Connection.findOneAndUpdate(
      {
        _id: connectionId,
        receiverUid: firebaseUid,
        status: 'accepted',
        $or: [
          { conversationId: null },
          { conversationId: { $exists: false } },
        ],
      },
      { $set: { conversationId: deterministicConversationId } },
      { new: true, runValidators: true },
    )
    connection = preparedConnection ?? await Connection.findById(connectionId)

    if (
      !connection
      || connection.status !== 'accepted'
      || connection.conversationId !== deterministicConversationId
    ) {
      throw new AppError(409, 'The accepted connection could not be prepared for retry')
    }
  }

  try {
    await ensureConversation(connection)
  } catch (error) {
    if (error instanceof AppError) {
      throw error
    }
    throw new AppError(
      503,
      'The connection was accepted, but conversation initialization failed. Retry acceptance to try again.',
    )
  }

  if (transitionedToAccepted) {
    await createNotificationSafely({
      recipientUid: connection.senderUid,
      actorUid: connection.receiverUid,
      actorName: receiverName,
      type: 'connection_accepted',
      message: `${receiverName} accepted your connection request. You can chat now!`,
      link: `/chats/${encodeURIComponent(connection.conversationId)}`,
    })
  }

  return {
    connectionId: connection._id.toString(),
    senderUid: connection.senderUid,
    receiverUid: connection.receiverUid,
    status: connection.status,
    conversationId: connection.conversationId,
  }
}

export async function rejectConnectionRequest(firebaseUid, connectionId) {
  const connection = await Connection.findById(connectionId)
  if (!connection) {
    throw new AppError(404, 'Connection request not found')
  }
  if (connection.receiverUid !== firebaseUid) {
    throw new AppError(403, 'Only the recipient can reject this request')
  }
  if (connection.status !== 'pending') {
    throw new AppError(409, 'Only pending requests can be rejected')
  }

  const rejectedConnection = await Connection.findOneAndUpdate(
    {
      _id: connectionId,
      receiverUid: firebaseUid,
      status: 'pending',
    },
    { $set: { status: 'rejected' } },
    { new: true, runValidators: true },
  )

  if (!rejectedConnection) {
    throw new AppError(409, 'The request is no longer pending')
  }

  return {
    connectionId: rejectedConnection._id.toString(),
    senderUid: rejectedConnection.senderUid,
    receiverUid: rejectedConnection.receiverUid,
    status: rejectedConnection.status,
  }
}
