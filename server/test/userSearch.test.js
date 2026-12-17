import assert from 'node:assert/strict'
import test from 'node:test'
import Connection from '../src/models/connection.model.js'
import UserProfile from '../src/models/userProfile.model.js'
import { userSearchQuerySchema } from '../src/schemas/userSearch.schema.js'
import { searchUsers } from '../src/services/userSearch.service.js'

function profile(firebaseUid, overrides = {}) {
  return {
    firebaseUid,
    availabilityStatus: 'active',
    name: 'R.h+ul',
    age: 25,
    occupation: 'Designer',
    city: 'toronto',
    preferredLocations: ['midtown'],
    budgetMin: 700,
    budgetMax: 1000,
    foodPreference: 'vegetarian',
    smoking: 'no',
    cleanliness: 'very_clean',
    email: 'private@example.test',
    ...overrides,
  }
}

function mockSearchModels(t, candidates, connections) {
  let candidateFilter
  t.mock.method(UserProfile, 'findOne', async () => profile('viewer'))
  t.mock.method(Connection, 'find', () => ({
    select() {
      return this
    },
    async lean() {
      return connections
    },
  }))
  t.mock.method(UserProfile, 'find', (filter) => {
    candidateFilter = filter
    return {
      select() {
        return this
      },
      async lean() {
        const expression = new RegExp(filter.name.$regex, filter.name.$options)
        return candidates.filter((candidate) => expression.test(candidate.name))
      },
    }
  })
  return {
    get candidateFilter() {
      return candidateFilter
    },
  }
}

test('name search validates query length and pagination bounds', () => {
  assert.deepEqual(userSearchQuerySchema.parse({ q: '  RaH ' }), {
    q: 'RaH',
    page: 1,
    limit: 10,
  })
  assert.equal(userSearchQuerySchema.safeParse({ q: ' a ' }).success, false)
  assert.equal(userSearchQuerySchema.safeParse({ q: 'rahul', limit: '21' }).success, false)
})

test('search escapes regex input, matches case-insensitively, excludes inactive/connected users, and paginates ranked results', async (t) => {
  const fixture = mockSearchModels(t, [
    profile('best', { name: 'r.H+ul best' }),
    profile('second', {
      name: 'R.h+ul second',
      budgetMin: 2500,
      budgetMax: 3000,
      city: 'ottawa',
      preferredLocations: ['west end'],
      foodPreference: 'vegan',
      smoking: 'yes',
      cleanliness: 'relaxed',
    }),
    profile('paused', { name: 'R.h+ul paused', availabilityStatus: 'paused' }),
    profile('connected', { name: 'R.h+ul connected' }),
    profile('viewer', { name: 'R.h+ul viewer' }),
    profile('not-literal-match', { name: 'Rahul not a literal dot' }),
  ], [
    { senderUid: 'viewer', receiverUid: 'connected', status: 'pending' },
    { senderUid: 'accepted', receiverUid: 'viewer', status: 'accepted' },
  ])
  const query = userSearchQuerySchema.parse({ q: ' R.h+ ', page: '1', limit: '1' })

  const pageOne = await searchUsers('viewer', query)
  const pageTwo = await searchUsers('viewer', { ...query, page: 2 })

  assert.equal(fixture.candidateFilter.availabilityStatus, 'active')
  assert.equal(fixture.candidateFilter.name.$options, 'i')
  assert.equal(fixture.candidateFilter.name.$regex, 'R\\.h\\+')
  assert.deepEqual(fixture.candidateFilter.firebaseUid.$nin.sort(), ['accepted', 'connected'])
  assert.equal(pageOne.users[0].userId, 'best')
  assert.equal(pageTwo.users[0].userId, 'second')
  assert.equal(pageOne.pagination.total, 2)
  assert.equal('email' in pageOne.users[0], false)
})
