import mongoose from 'mongoose'
import UserProfile from '../models/userProfile.model.js'
import { AppError } from '../utils/AppError.js'
import { getProfile } from './profile.service.js'
import { calculateCompatibility } from './matching.service.js'

const publicCandidateFields = [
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
  'moveInDate',
  'photoUrl',
]

async function getConnectedUserIds(firebaseUid) {
  const connectionCollection = mongoose.connection.collection('connections')
  const connections = await connectionCollection.find(
    {
      status: { $in: ['pending', 'accepted'] },
      $or: [
        { senderUid: firebaseUid },
        { receiverUid: firebaseUid },
      ],
    },
    {
      projection: {
        senderUid: 1,
        receiverUid: 1,
        _id: 0,
      },
    },
  ).toArray()

  return new Set(connections.map((connection) => (
    connection.senderUid === firebaseUid
      ? connection.receiverUid
      : connection.senderUid
  )))
}

function toPublicUser(candidate, compatibility) {
  return {
    userId: candidate.firebaseUid,
    name: candidate.name,
    age: candidate.age,
    occupation: candidate.occupation,
    city: candidate.city,
    preferredLocations: candidate.preferredLocations,
    budgetMin: candidate.budgetMin,
    budgetMax: candidate.budgetMax,
    foodPreference: candidate.foodPreference,
    smoking: candidate.smoking,
    cleanliness: candidate.cleanliness,
    moveInDate: candidate.moveInDate,
    photoUrl: candidate.photoUrl ?? null,
    compatibility: {
      totalScore: compatibility.totalScore,
      budgetScore: compatibility.budgetScore,
      locationScore: compatibility.locationScore,
      lifestyleScore: compatibility.lifestyleScore,
    },
  }
}

export async function discoverUsers(firebaseUid, {
  page = 1,
  limit = 10,
  city,
  minScore,
} = {}) {
  const currentProfile = await getProfile(firebaseUid)
  if (currentProfile.availabilityStatus !== 'active') {
    throw new AppError(403, 'Your profile must be active to discover flatmates')
  }

  const candidateQuery = {
    firebaseUid: { $ne: firebaseUid },
    availabilityStatus: 'active',
  }
  if (city) {
    candidateQuery.city = city
  }

  const [candidates, connectedUserIds] = await Promise.all([
    UserProfile.find(candidateQuery)
      .select(publicCandidateFields.join(' '))
      .lean(),
    getConnectedUserIds(firebaseUid),
  ])

  const rankedCandidates = candidates
    .filter((candidate) => (
      candidate.firebaseUid !== firebaseUid
      && candidate.availabilityStatus === 'active'
      && (!city || candidate.city === city)
      && !connectedUserIds.has(candidate.firebaseUid)
    ))
    .map((candidate) => ({
      candidate,
      compatibility: calculateCompatibility(currentProfile, candidate),
    }))
    .filter(({ compatibility }) => minScore === undefined
      || compatibility.totalScore >= minScore)
    .sort((a, b) => (
      b.compatibility.totalScore - a.compatibility.totalScore
      || a.candidate.firebaseUid.localeCompare(b.candidate.firebaseUid)
    ))

  const total = rankedCandidates.length
  const start = (page - 1) * limit
  const users = rankedCandidates
    .slice(start, start + limit)
    .map(({ candidate, compatibility }) => toPublicUser(candidate, compatibility))

  return {
    users,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}
