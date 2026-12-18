import assert from 'node:assert/strict'
import test from 'node:test'
import mongoose from 'mongoose'
import UserProfile from '../src/models/userProfile.model.js'
import { discoveryQuerySchema } from '../src/schemas/discovery.schema.js'
import { discoverUsers } from '../src/services/discovery.service.js'

const viewer = {
  firebaseUid: 'viewer',
  availabilityStatus: 'active',
  budgetMin: 800,
  budgetMax: 1200,
  city: 'toronto',
  preferredLocations: ['midtown'],
  foodPreference: 'vegetarian',
  smoking: 'no',
  cleanliness: 'very_clean',
  moveInDate: new Date('2027-01-01T00:00:00.000Z'),
}

function candidate(firebaseUid, overrides = {}) {
  return {
    firebaseUid,
    availabilityStatus: 'active',
    name: firebaseUid,
    age: 24,
    occupation: 'Designer',
    city: 'toronto',
    preferredLocations: ['midtown'],
    budgetMin: 800,
    budgetMax: 1200,
    foodPreference: 'vegetarian',
    smoking: 'no',
    cleanliness: 'very_clean',
    moveInDate: new Date('2027-01-01T00:00:00.000Z'),
    ...overrides,
  }
}

function mockDiscoveryData(t, candidates, connections) {
  t.mock.method(UserProfile, 'findOne', async () => viewer)
  t.mock.method(UserProfile, 'find', () => ({
    select() {
      return this
    },
    async lean() {
      return candidates
    },
  }))
  t.mock.method(mongoose.connection, 'collection', () => ({
    find(query) {
      return {
        async toArray() {
          return connections.filter((connection) => (
            query.status.$in.includes(connection.status)
            && (
              connection.senderUid === query.$or[0].senderUid
              || connection.receiverUid === query.$or[0].senderUid
            )
          ))
        },
      }
    },
  }))
}

test('discovery query defaults and validates limits and minimum score', () => {
  assert.deepEqual(discoveryQuerySchema.parse({}), { page: 1, limit: 10 })
  assert.equal(discoveryQuerySchema.safeParse({ page: '0' }).success, false)
  assert.equal(discoveryQuerySchema.safeParse({ limit: '31' }).success, false)
  assert.equal(discoveryQuerySchema.safeParse({ minScore: '101' }).success, false)
})

test('discovery excludes self, inactive users, and pending or accepted connections in either direction', async (t) => {
  const candidates = [
    candidate('best-match'),
    candidate('pending-match'),
    candidate('accepted-match'),
    candidate('inactive-match', { availabilityStatus: 'paused' }),
    candidate('viewer'),
    candidate('other-match', {
      budgetMin: 2000,
      budgetMax: 2500,
      city: 'ottawa',
      preferredLocations: ['west end'],
      foodPreference: 'vegan',
      smoking: 'yes',
      cleanliness: 'relaxed',
    }),
  ]
  const connections = [
    { senderUid: 'viewer', receiverUid: 'pending-match', status: 'pending' },
    { senderUid: 'accepted-match', receiverUid: 'viewer', status: 'accepted' },
    { senderUid: 'viewer', receiverUid: 'other-match', status: 'rejected' },
  ]
  mockDiscoveryData(t, candidates, connections)

  const result = await discoverUsers('viewer', { page: 1, limit: 10 })
  assert.deepEqual(result.users.map((user) => user.userId), ['best-match', 'other-match'])
  assert.equal(result.pagination.total, 2)
  assert.equal('firebaseUid' in result.users[0], false)
  assert.equal('_id' in result.users[0], false)
  assert.equal(result.users[0].foodPreference, 'vegetarian')
  assert.equal(result.users[0].smoking, 'no')
  assert.equal(result.users[0].cleanliness, 'very_clean')
  assert.equal(result.users[0].moveInDate.toISOString(), '2027-01-01T00:00:00.000Z')
  assert.deepEqual(Object.keys(result.users[0].compatibility), [
    'totalScore',
    'budgetScore',
    'locationScore',
    'lifestyleScore',
  ])
})

test('discovery sorts before paginating and applies city and score filters', async (t) => {
  mockDiscoveryData(t, [
    candidate('best-match'),
    candidate('other-match', {
      budgetMin: 2000,
      budgetMax: 2500,
      city: 'ottawa',
      preferredLocations: ['west end'],
      foodPreference: 'vegan',
      smoking: 'yes',
      cleanliness: 'relaxed',
    }),
  ], [])

  const firstPage = await discoverUsers('viewer', { page: 1, limit: 1 })
  const secondPage = await discoverUsers('viewer', { page: 2, limit: 1 })
  assert.equal(firstPage.users[0].userId, 'best-match')
  assert.equal(secondPage.users[0].userId, 'other-match')
  assert.equal(firstPage.pagination.totalPages, 2)

  const filtered = await discoverUsers('viewer', {
    page: 1,
    limit: 10,
    city: 'ottawa',
    minScore: 0,
  })
  assert.deepEqual(filtered.users.map((user) => user.userId), ['other-match'])

  const scoreFiltered = await discoverUsers('viewer', {
    page: 1,
    limit: 10,
    minScore: 80,
  })
  assert.deepEqual(scoreFiltered.users.map((user) => user.userId), ['best-match'])
})

test('discovery rejects an inactive current profile before querying candidates', async (t) => {
  t.mock.method(UserProfile, 'findOne', async () => ({
    ...viewer,
    availabilityStatus: 'paused',
  }))
  let candidateQueryCount = 0
  t.mock.method(UserProfile, 'find', () => {
    candidateQueryCount += 1
    throw new Error('Candidate query must not run for inactive profiles')
  })

  await assert.rejects(
    discoverUsers('viewer'),
    (error) => error.statusCode === 403,
  )
  assert.equal(candidateQueryCount, 0)
})
