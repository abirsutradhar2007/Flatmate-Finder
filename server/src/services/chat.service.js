import Connection from '../models/connection.model.js'
import UserProfile from '../models/userProfile.model.js'
import { firestore } from '../config/firebase.js'
import { AppError } from '../utils/AppError.js'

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

function hasExpectedParticipants(participants, connection) {
  const expected = new Set([connection.senderUid, connection.receiverUid])
  return Array.isArray(participants)
    && participants.length === expected.size
    && new Set(participants).size === expected.size
    && participants.every((participant) => expected.has(participant))
}

function timestampMillis(timestamp) {
  if (!timestamp) {
    return null
  }
  if (typeof timestamp.toMillis === 'function') {
    return timestamp.toMillis()
  }
  const date = timestamp instanceof Date ? timestamp : new Date(timestamp)
  const milliseconds = date.getTime()
  return Number.isFinite(milliseconds) ? milliseconds : null
}

function timestampIso(timestamp) {
  const milliseconds = timestampMillis(timestamp)
  return milliseconds === null ? null : new Date(milliseconds).toISOString()
}

function publicParticipant(profile) {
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

function conversationMetadata(conversationId, data, connection, profile) {
  return {
    conversationId,
    connectionId: connection._id.toString(),
    otherParticipant: publicParticipant(profile),
    lastMessage: typeof data.lastMessage === 'string' ? data.lastMessage : null,
    lastMessageAt: timestampIso(data.lastMessageAt),
    createdAt: timestampIso(data.createdAt),
    sortLastMessageAt: timestampMillis(data.lastMessageAt),
    sortCreatedAt: timestampMillis(data.createdAt),
  }
}

function sortConversations(a, b) {
  if (a.sortLastMessageAt !== b.sortLastMessageAt) {
    if (a.sortLastMessageAt === null) return 1
    if (b.sortLastMessageAt === null) return -1
    return b.sortLastMessageAt - a.sortLastMessageAt
  }

  if (a.sortCreatedAt !== b.sortCreatedAt) {
    if (a.sortCreatedAt === null) return 1
    if (b.sortCreatedAt === null) return -1
    return b.sortCreatedAt - a.sortCreatedAt
  }

  return a.conversationId.localeCompare(b.conversationId)
}

function toResponseConversation(conversation) {
  return {
    conversationId: conversation.conversationId,
    connectionId: conversation.connectionId,
    otherParticipant: conversation.otherParticipant,
    lastMessage: conversation.lastMessage,
    lastMessageAt: conversation.lastMessageAt,
  }
}

function toConversationConnectionFilter(firebaseUid, conversationIds) {
  return {
    status: 'accepted',
    conversationId: { $in: conversationIds },
    $or: [
      { senderUid: firebaseUid },
      { receiverUid: firebaseUid },
    ],
  }
}

export async function listChats(firebaseUid, page = 1, limit = 10) {
  const snapshot = await firestore.collection('conversations')
    .where('participants', 'array-contains', firebaseUid)
    .get()
  const conversationDocs = snapshot.docs
  const conversationIds = conversationDocs.map((document) => document.id)

  if (conversationIds.length === 0) {
    return {
      chats: [],
      pagination: { page, limit, total: 0, totalPages: 0 },
    }
  }

  const connections = await Connection.find(
    toConversationConnectionFilter(firebaseUid, conversationIds),
  )
    .select('senderUid receiverUid conversationId status')
    .lean()
  const connectionsById = new Map(
    connections.map((connection) => [connection.conversationId, connection]),
  )

  const validConversations = conversationDocs.flatMap((document) => {
    const data = document.data()
    const connection = connectionsById.get(document.id)

    if (
      !connection
      || !data
      || data.connectionId !== document.id
      || connection.conversationId !== document.id
      || connection._id.toString() !== document.id
      || !hasExpectedParticipants(data.participants, connection)
      || !data.participants.includes(firebaseUid)
    ) {
      return []
    }

    return [{
      conversationId: document.id,
      data,
      connection,
      otherUid: connection.senderUid === firebaseUid
        ? connection.receiverUid
        : connection.senderUid,
    }]
  })

  const otherUids = [...new Set(validConversations.map((conversation) => conversation.otherUid))]
  const profiles = otherUids.length === 0
    ? []
    : await UserProfile.find({ firebaseUid: { $in: otherUids } })
      .select(publicProfileFields.join(' '))
      .lean()
  const profilesByUid = new Map(profiles.map((profile) => [profile.firebaseUid, profile]))

  const chats = validConversations.flatMap(({ conversationId, data, connection, otherUid }) => {
    const profile = profilesByUid.get(otherUid)
    return profile
      ? [conversationMetadata(conversationId, data, connection, profile)]
      : []
  }).sort(sortConversations)

  const total = chats.length
  const start = (page - 1) * limit

  return {
    chats: chats.slice(start, start + limit).map(toResponseConversation),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}

export async function getChat(firebaseUid, conversationId) {
  const snapshot = await firestore.collection('conversations').doc(conversationId).get()
  if (!snapshot.exists) {
    throw new AppError(404, 'Conversation not found')
  }

  const data = snapshot.data()
  if (!data || !Array.isArray(data.participants)) {
    throw new AppError(404, 'Conversation metadata is invalid')
  }
  if (!data.participants.includes(firebaseUid)) {
    throw new AppError(403, 'You are not a participant in this conversation')
  }

  const connection = await Connection.findOne({
    _id: conversationId,
    conversationId,
    status: 'accepted',
  }).lean()
  if (
    !connection
    || data.connectionId !== conversationId
    || !hasExpectedParticipants(data.participants, connection)
  ) {
    throw new AppError(404, 'Accepted conversation not found')
  }

  const otherUid = connection.senderUid === firebaseUid
    ? connection.receiverUid
    : connection.senderUid
  const profile = await UserProfile.findOne({ firebaseUid: otherUid })
    .select(publicProfileFields.join(' '))
    .lean()
  if (!profile) {
    throw new AppError(404, 'Other participant profile not found')
  }

  return toResponseConversation(
    conversationMetadata(conversationId, data, connection, profile),
  )
}
