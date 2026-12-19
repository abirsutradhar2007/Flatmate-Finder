import Connection from '../models/connection.model.js'
import UserProfile from '../models/userProfile.model.js'
import { getProfile } from './profile.service.js'
import { calculateCompatibility } from './matching.service.js'

const publicProfileFields = [
  'firebaseUid',
  'availabilityStatus',
  'name',
  'age',
  'occupation',
  'city',
  'preferredLocations',
  'budgetMin',
  'budgetMax',
  'foodPreference',
  'smoking',
  'cleanliness',
  'photoUrl',
]

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function toPublicResult(profile, compatibility) {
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
    compatibility: {
      totalScore: compatibility.totalScore,
      budgetScore: compatibility.budgetScore,
      locationScore: compatibility.locationScore,
      lifestyleScore: compatibility.lifestyleScore,
    },
  }
}

async function getExcludedUserIds(firebaseUid) {
  const existingConnections = await Connection.find({
    status: { $in: ['pending', 'accepted'] },
    $or: [
      { senderUid: firebaseUid },
      { receiverUid: firebaseUid },
    ],
  })
    .select('senderUid receiverUid')
    .lean()

  return new Set(existingConnections.map((connection) => (
    connection.senderUid === firebaseUid
      ? connection.receiverUid
      : connection.senderUid
  )))
}

export async function searchUsers(firebaseUid, { q, page = 1, limit = 10 }) {
  const currentProfile = await getProfile(firebaseUid)
  const excludedUserIds = await getExcludedUserIds(firebaseUid)
  const searchExpression = escapeRegex(q)
  const candidateQuery = {
    firebaseUid: {
      $ne: firebaseUid,
      $nin: [...excludedUserIds],
    },
    availabilityStatus: 'active',
    name: { $regex: searchExpression, $options: 'i' },
  }

  const candidates = await UserProfile.find(candidateQuery)
    .select(publicProfileFields.join(' '))
    .lean()

  const rankedResults = candidates
    .filter((candidate) => (
      candidate.firebaseUid !== firebaseUid
      && candidate.availabilityStatus === 'active'
      && !excludedUserIds.has(candidate.firebaseUid)
    ))
    .map((candidate) => ({
      candidate,
      compatibility: calculateCompatibility(currentProfile, candidate),
    }))
    .sort((a, b) => (
      b.compatibility.totalScore - a.compatibility.totalScore
      || a.candidate.firebaseUid.localeCompare(b.candidate.firebaseUid)
    ))

  const total = rankedResults.length
  const start = (page - 1) * limit

  return {
    users: rankedResults
      .slice(start, start + limit)
      .map(({ candidate, compatibility }) => toPublicResult(candidate, compatibility)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}
