import assert from 'node:assert/strict'
import test from 'node:test'
import Connection from '../src/models/connection.model.js'
import UserProfile from '../src/models/userProfile.model.js'
import {
  connectionParamsSchema,
  createConnectionSchema,
} from '../src/schemas/connection.schema.js'
import {
  cancelConnectionRequest,
  createPairKey,
  getIncomingRequests,
  getOutgoingRequests,
  sendConnectionRequest,
} from '../src/services/connection.service.js'

function activeProfile(firebaseUid, overrides = {}) {
  return {
    firebaseUid,
    availabilityStatus: 'active',
    name: `Name ${firebaseUid}`,
    age: 25,
    occupation: 'Designer',
    city: 'toronto',
    preferredLocations: ['midtown'],
    budgetMin: 700,
    budgetMax: 1000,
    ...overrides,
  }
}

function mockProfiles(t, profiles) {
  t.mock.method(UserProfile, 'findOne', async ({ firebaseUid }) => profiles[firebaseUid] ?? null)
}

test('pair keys are independent of request direction', () => {
  assert.equal(createPairKey('z-user', 'a-user'), 'a-user_z-user')
  assert.equal(createPairKey('a-user', 'z-user'), 'a-user_z-user')
})

test('connection request inputs validate receiver UIDs and MongoDB IDs', () => {
  assert.equal(createConnectionSchema.safeParse({ receiverUid: ' user-1 ' }).success, true)
  assert.equal(createConnectionSchema.safeParse({ receiverUid: '  ' }).success, false)
  assert.equal(createConnectionSchema.safeParse({ receiverUid: 'x'.repeat(129) }).success, false)
  assert.equal(connectionParamsSchema.safeParse({
    connectionId: '507f1f77bcf86cd799439011',
  }).success, true)
  assert.equal(connectionParamsSchema.safeParse({ connectionId: 'not-an-object-id' }).success, false)
})

test('send request rejects self-requests before database access', async (t) => {
  let profileLookups = 0
  t.mock.method(UserProfile, 'findOne', async () => {
    profileLookups += 1
    return activeProfile('same-user')
  })

  await assert.rejects(
    sendConnectionRequest('same-user', 'same-user'),
    (error) => error.statusCode === 400,
  )
  assert.equal(profileLookups, 0)
})

test('send request rejects duplicate pending requests in either direction', async (t) => {
  mockProfiles(t, {
    sender: activeProfile('sender'),
    receiver: activeProfile('receiver'),
  })
  let lookupCount = 0
  t.mock.method(Connection, 'findOne', async () => {
    lookupCount += 1
    return lookupCount === 1
      ? { senderUid: 'sender', receiverUid: 'receiver', status: 'pending' }
      : { senderUid: 'receiver', receiverUid: 'sender', status: 'pending' }
  })

  await assert.rejects(
    sendConnectionRequest('sender', 'receiver'),
    (error) => error.statusCode === 409 && /pending connection request/.test(error.message),
  )

  await assert.rejects(
    sendConnectionRequest('sender', 'receiver'),
    (error) => error.statusCode === 409 && /incoming request/.test(error.message),
  )
})

test('send request rejects already accepted pairs', async (t) => {
  mockProfiles(t, {
    sender: activeProfile('sender'),
    receiver: activeProfile('receiver'),
  })
  t.mock.method(Connection, 'findOne', async () => ({ status: 'accepted' }))

  await assert.rejects(
    sendConnectionRequest('sender', 'receiver'),
    (error) => error.statusCode === 409 && /already connected/.test(error.message),
  )
})

test('send request reactivates a cancelled pair as a new pending request', async (t) => {
  mockProfiles(t, {
    sender: activeProfile('sender'),
    receiver: activeProfile('receiver'),
  })
  const cancelledConnection = {
    _id: 'connection-id',
    senderUid: 'sender',
    receiverUid: 'receiver',
    status: 'cancelled',
  }
  t.mock.method(Connection, 'findOne', async () => cancelledConnection)
  let updateArguments
  t.mock.method(Connection, 'findOneAndUpdate', async (...args) => {
    updateArguments = args
    return {
      ...cancelledConnection,
      ...args[1].$set,
    }
  })
  t.mock.method(Connection.prototype, 'save', async () => {
    assert.fail('A cancelled pair should be reactivated, not inserted again')
  })

  const resent = await sendConnectionRequest('sender', 'receiver')

  assert.equal(resent.status, 'pending')
  assert.equal(resent.senderUid, 'sender')
  assert.equal(resent.receiverUid, 'receiver')
  assert.deepEqual(updateArguments[0], {
    _id: 'connection-id',
    status: 'cancelled',
  })
  assert.deepEqual(updateArguments[1].$set, {
    senderUid: 'sender',
    receiverUid: 'receiver',
    status: 'pending',
  })
})

test('send request still rejects previously rejected pairs', async (t) => {
  mockProfiles(t, {
    sender: activeProfile('sender'),
    receiver: activeProfile('receiver'),
  })
  t.mock.method(Connection, 'findOne', async () => ({ status: 'rejected' }))

  await assert.rejects(
    sendConnectionRequest('sender', 'receiver'),
    (error) => error.statusCode === 409 && /already exists for this pair/.test(error.message),
  )
})

test('send request rejects inactive profiles and never creates a request', async (t) => {
  mockProfiles(t, {
    sender: activeProfile('sender'),
    receiver: activeProfile('receiver', { availabilityStatus: 'paused' }),
  })
  let connectionLookups = 0
  t.mock.method(Connection, 'findOne', async () => {
    connectionLookups += 1
    return null
  })

  await assert.rejects(
    sendConnectionRequest('sender', 'receiver'),
    (error) => error.statusCode === 409 && /not active/.test(error.message),
  )
  assert.equal(connectionLookups, 0)
})

test('send request also rejects an inactive sender profile', async (t) => {
  mockProfiles(t, {
    sender: activeProfile('sender', { availabilityStatus: 'found' }),
    receiver: activeProfile('receiver'),
  })

  await assert.rejects(
    sendConnectionRequest('sender', 'receiver'),
    (error) => error.statusCode === 409 && /Your profile must be active/.test(error.message),
  )
})

test('send request creates a pending record and maps duplicate-key races to conflict', async (t) => {
  mockProfiles(t, {
    sender: activeProfile('sender'),
    receiver: activeProfile('receiver'),
  })
  t.mock.method(Connection, 'findOne', async () => null)
  let saveCount = 0
  t.mock.method(Connection.prototype, 'save', async function save() {
    saveCount += 1
    if (saveCount > 1) {
      throw { code: 11000 }
    }
    return this
  })

  const created = await sendConnectionRequest('sender', 'receiver')
  assert.equal(created.status, 'pending')
  assert.equal(created.pairKey, 'receiver_sender')

  await assert.rejects(
    sendConnectionRequest('sender', 'receiver'),
    (error) => error.statusCode === 409,
  )
})

function mockRequestLists(t, records, profiles) {
  t.mock.method(Connection, 'find', (filter) => {
    let skip = 0
    let limit = records.length
    const isOutgoing = filter.senderUid === 'viewer'
    const listRecords = isOutgoing
      ? records.map((record) => ({
        ...record,
        senderUid: 'viewer',
        receiverUid: record.senderUid,
      }))
      : records
    return {
      sort() {
        return this
      },
      skip(value) {
        skip = value
        return this
      },
      limit(value) {
        limit = value
        return this
      },
      async lean() {
        return listRecords.slice(skip, skip + limit)
      },
    }
  })
  t.mock.method(Connection, 'countDocuments', async () => records.length)
  t.mock.method(UserProfile, 'find', () => ({
    select() {
      return this
    },
    async lean() {
      return profiles
    },
  }))
}

test('incoming and outgoing requests paginate and return only public profile data', async (t) => {
  const records = [
    {
      _id: { toString: () => 'connection-2' },
      senderUid: 'sender-2',
      receiverUid: 'viewer',
      status: 'pending',
      createdAt: new Date('2027-01-02'),
    },
    {
      _id: { toString: () => 'connection-1' },
      senderUid: 'sender-1',
      receiverUid: 'viewer',
      status: 'pending',
      createdAt: new Date('2027-01-01'),
    },
  ]
  const profiles = [
    activeProfile('sender-2', { email: 'private@example.test' }),
    activeProfile('sender-1'),
  ]
  mockRequestLists(t, records, profiles)

  const incoming = await getIncomingRequests('viewer', 2, 1)
  assert.equal(incoming.requests[0].connectionId, 'connection-1')
  assert.equal(incoming.pagination.totalPages, 2)
  assert.equal(incoming.requests[0].user.userId, 'sender-1')
  assert.equal('email' in incoming.requests[0].user, false)

  const outgoing = await getOutgoingRequests('viewer', 1, 1)
  assert.equal(outgoing.requests[0].user.userId, 'sender-2')
})

test('only the original sender may cancel a pending request', async (t) => {
  t.mock.method(Connection, 'findById', async () => ({
    senderUid: 'original-sender',
    status: 'pending',
  }))
  let updates = 0
  t.mock.method(Connection, 'findOneAndUpdate', async () => {
    updates += 1
    return null
  })

  await assert.rejects(
    cancelConnectionRequest('someone-else', '507f1f77bcf86cd799439011'),
    (error) => error.statusCode === 403,
  )
  assert.equal(updates, 0)
})

test('sender cancellation updates the pending record without deleting it', async (t) => {
  const id = '507f1f77bcf86cd799439011'
  t.mock.method(Connection, 'findById', async () => ({
    senderUid: 'sender',
    status: 'pending',
  }))
  let updateFilter
  t.mock.method(Connection, 'findOneAndUpdate', async (filter, update) => {
    updateFilter = { filter, update }
    return {
      _id: { toString: () => id },
      status: 'cancelled',
      createdAt: new Date('2027-01-01'),
    }
  })

  const result = await cancelConnectionRequest('sender', id)
  assert.equal(result.status, 'cancelled')
  assert.equal(updateFilter.filter.status, 'pending')
  assert.equal(updateFilter.update.$set.status, 'cancelled')
})
