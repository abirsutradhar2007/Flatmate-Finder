import mongoose from 'mongoose'
import Connection from '../models/connection.model.js'
import UserProfile from '../models/userProfile.model.js'
import { AppError } from '../utils/AppError.js'

function pendingConnectionsFilter(firebaseUid) {
  return {
    status: 'pending',
    $or: [
      { senderUid: firebaseUid },
      { receiverUid: firebaseUid },
    ],
  }
}

async function updateAvailabilityInTransaction(firebaseUid, availabilityStatus, session) {
  const profile = await UserProfile.findOne({ firebaseUid }).session(session)
  if (!profile) {
    throw new AppError(404, 'Profile not found')
  }

  const statusChanged = profile.availabilityStatus !== availabilityStatus
  if (statusChanged) {
    profile.availabilityStatus = availabilityStatus
    await profile.save({ session })
  }

  let cancelledRequests = 0
  if (availabilityStatus !== 'active') {
    const hasPendingConnections = await Connection.exists(
      pendingConnectionsFilter(firebaseUid),
    ).session(session)

    if (hasPendingConnections) {
      const result = await Connection.updateMany(
        pendingConnectionsFilter(firebaseUid),
        { $set: { status: 'cancelled' } },
        { session },
      )
      cancelledRequests = result.modifiedCount ?? 0
    }
  }

  return {
    availabilityStatus,
    cancelledRequests,
  }
}

function transactionNotSupported(error) {
  const message = error.message ?? ''
  return (
    (error.code === 20 && /transaction/i.test(message))
    || /Transaction numbers are only allowed on a replica set member or mongos/i.test(message)
    || /transactions are not supported/i.test(message)
  )
}

async function updateAvailabilityWithoutTransaction(firebaseUid, availabilityStatus) {
  const profile = await UserProfile.findOne({ firebaseUid })
  if (!profile) {
    throw new AppError(404, 'Profile not found')
  }

  const previousStatus = profile.availabilityStatus
  const statusChanged = previousStatus !== availabilityStatus

  if (statusChanged) {
    const updatedProfile = await UserProfile.findOneAndUpdate(
      { firebaseUid, availabilityStatus: previousStatus },
      { $set: { availabilityStatus } },
      { new: true, runValidators: true },
    )

    if (!updatedProfile) {
      const latestProfile = await UserProfile.findOne({ firebaseUid })
      if (latestProfile?.availabilityStatus === availabilityStatus) {
        return {
          availabilityStatus,
          cancelledRequests: 0,
        }
      }
      throw new AppError(409, 'Profile availability changed concurrently; retry the request')
    }
  }

  const cancelledConnectionIds = []
  try {
    if (availabilityStatus !== 'active') {
      const pendingConnections = await Connection.find(pendingConnectionsFilter(firebaseUid))
        .select('_id')
        .lean()

      for (const pendingConnection of pendingConnections) {
        const cancelledConnection = await Connection.findOneAndUpdate(
          {
            _id: pendingConnection._id,
            ...pendingConnectionsFilter(firebaseUid),
          },
          { $set: { status: 'cancelled' } },
          { new: true },
        )
        if (cancelledConnection) {
          cancelledConnectionIds.push(pendingConnection._id)
        }
      }
    }
  } catch (error) {
    const rollbackErrors = []

    for (const connectionId of cancelledConnectionIds) {
      try {
        await Connection.findOneAndUpdate(
          { _id: connectionId, status: 'cancelled' },
          { $set: { status: 'pending' } },
          { new: true },
        )
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError)
      }
    }

    try {
      if (statusChanged) {
        const restoredProfile = await UserProfile.findOneAndUpdate(
          { firebaseUid, availabilityStatus },
          { $set: { availabilityStatus: previousStatus } },
          { new: true, runValidators: true },
        )

        if (!restoredProfile) {
          const latestProfile = await UserProfile.findOne({ firebaseUid })
          if (latestProfile?.availabilityStatus !== previousStatus) {
            rollbackErrors.push(new Error('Profile availability rollback did not apply'))
          }
        }
      }
    } catch (rollbackError) {
      rollbackErrors.push(rollbackError)
    }

    if (rollbackErrors.length > 0) {
      console.error('Profile availability rollback was incomplete', rollbackErrors)
      throw new AppError(
        503,
        'Availability update failed and could not be fully rolled back; please retry or contact support',
      )
    }

    throw error
  }

  return {
    availabilityStatus,
    cancelledRequests: cancelledConnectionIds.length,
  }
}

export async function updateProfileAvailability(firebaseUid, availabilityStatus) {
  const session = await mongoose.startSession()
  let transactionResult
  let useFallback = false

  try {
    transactionResult = await session.withTransaction(
      () => updateAvailabilityInTransaction(firebaseUid, availabilityStatus, session),
    )
  } catch (error) {
    if (!transactionNotSupported(error)) {
      throw error
    }
    useFallback = true
  } finally {
    await session.endSession()
  }

  if (useFallback) {
    return updateAvailabilityWithoutTransaction(firebaseUid, availabilityStatus)
  }

  return transactionResult
}
