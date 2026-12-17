import assert from 'node:assert/strict'
import test from 'node:test'
import { firestore } from '../src/config/firebase.js'
import Connection from '../src/models/connection.model.js'
import UserProfile from '../src/models/userProfile.model.js'
import {
  acceptConnectionRequest,
  rejectConnectionRequest,
} from '../src/services/connection.service.js'

const connectionId = '507f1f77bcf86cd799439011'

function makeConnection(overrides = {}) {
  return {
    _id: { toString: () => connectionId },
    senderUid: 'rahulUid',
    receiverUid: 'priyaUid',
    status: 'pending',
    conversationId: null,
    ...overrides,
  }
}

function mockConnection(t, state) {
  t.mock.method(Connection, 'findById', async () => state)
  t.mock.method(Connection, 'findOneAndUpdate', async (filter, update) => {
    if (state.status !== filter.status) {
      return null
    }
    Object.assign(state, update.$set)
    return state
  })
}

function mockActiveProfiles(t, inactiveUid) {
  t.mock.method(UserProfile, 'findOne', async ({ firebaseUid }) => ({
    firebaseUid,
    availabilityStatus: firebaseUid === inactiveUid ? 'paused' : 'active',
  }))
}

function mockFirestore(t, { existingData = null, failFirst = false } = {}) {
  let documentData = existingData
  let transactionCount = 0
  let createCount = 0

  t.mock.method(firestore, 'collection', (collectionName) => {
    assert.equal(collectionName, 'conversations')
    return {
      doc(documentId) {
        assert.equal(documentId, connectionId)
        return { id: documentId }
      },
    }
  })
  t.mock.method(firestore, 'runTransaction', async (callback) => {
    transactionCount += 1
    if (failFirst && transactionCount === 1) {
      throw new Error('Temporary Firestore outage')
    }

    return callback({
      async get() {
        return {
          exists: documentData !== null,
          data: () => documentData,
        }
      },
      create(_reference, data) {
        createCount += 1
        documentData = data
      },
    })
  })

  return {
    get documentData() {
      return documentData
    },
    get transactionCount() {
      return transactionCount
    },
    get createCount() {
      return createCount
    },
  }
}

test('receiver accepts and creates the deterministic Firestore conversation', async (t) => {
  const connection = makeConnection()
  mockConnection(t, connection)
  mockActiveProfiles(t)
  const firestoreState = mockFirestore(t)

  const result = await acceptConnectionRequest('priyaUid', connectionId)

  assert.equal(connection.status, 'accepted')
  assert.equal(connection.conversationId, connectionId)
  assert.equal(result.conversationId, connectionId)
  assert.deepEqual(firestoreState.documentData.participants, ['rahulUid', 'priyaUid'])
  assert.equal(firestoreState.documentData.connectionId, connectionId)
  assert.equal(firestoreState.documentData.lastMessage, null)
  assert.equal(firestoreState.documentData.lastMessageAt, null)
  assert.equal(firestoreState.createCount, 1)
})

test('sender and unrelated users cannot accept a connection', async (t) => {
  const connection = makeConnection()
  mockConnection(t, connection)
  let profileLookups = 0
  t.mock.method(UserProfile, 'findOne', async () => {
    profileLookups += 1
    return { availabilityStatus: 'active' }
  })

  await assert.rejects(
    acceptConnectionRequest('rahulUid', connectionId),
    (error) => error.statusCode === 403,
  )
  await assert.rejects(
    acceptConnectionRequest('unrelatedUid', connectionId),
    (error) => error.statusCode === 403,
  )
  assert.equal(profileLookups, 0)
})

test('accept returns 404 for a missing connection', async (t) => {
  t.mock.method(Connection, 'findById', async () => null)

  await assert.rejects(
    acceptConnectionRequest('priyaUid', connectionId),
    (error) => error.statusCode === 404,
  )
})

test('inactive profiles cannot transition a pending request to accepted', async (t) => {
  const connection = makeConnection()
  mockConnection(t, connection)
  mockActiveProfiles(t, 'rahulUid')

  await assert.rejects(
    acceptConnectionRequest('priyaUid', connectionId),
    (error) => error.statusCode === 409,
  )
  assert.equal(connection.status, 'pending')
})

test('Firestore failure preserves acceptance and retry creates the conversation once', async (t) => {
  const connection = makeConnection()
  mockConnection(t, connection)
  mockActiveProfiles(t)
  const firestoreState = mockFirestore(t, { failFirst: true })

  await assert.rejects(
    acceptConnectionRequest('priyaUid', connectionId),
    (error) => error.statusCode === 503 && /Retry acceptance/.test(error.message),
  )
  assert.equal(connection.status, 'accepted')
  assert.equal(connection.conversationId, connectionId)
  assert.equal(firestoreState.documentData, null)

  const retried = await acceptConnectionRequest('priyaUid', connectionId)
  assert.equal(retried.status, 'accepted')
  assert.equal(firestoreState.transactionCount, 2)
  assert.equal(firestoreState.createCount, 1)
})

test('repeated acceptance does not duplicate or overwrite an existing conversation', async (t) => {
  const existingData = {
    participants: ['priyaUid', 'rahulUid'],
    connectionId,
    createdAt: 'original-created-at',
    lastMessage: 'Preserve this message',
    lastMessageAt: 'original-message-time',
  }
  const connection = makeConnection({
    status: 'accepted',
    conversationId: connectionId,
  })
  mockConnection(t, connection)
  const firestoreState = mockFirestore(t, { existingData })

  await acceptConnectionRequest('priyaUid', connectionId)
  await acceptConnectionRequest('priyaUid', connectionId)

  assert.equal(firestoreState.createCount, 0)
  assert.equal(firestoreState.documentData.lastMessage, 'Preserve this message')
  assert.equal(firestoreState.documentData.createdAt, 'original-created-at')
})

test('reject is limited to the receiver and does not create a conversation', async (t) => {
  const connection = makeConnection()
  mockConnection(t, connection)

  await assert.rejects(
    rejectConnectionRequest('rahulUid', connectionId),
    (error) => error.statusCode === 403,
  )
  const result = await rejectConnectionRequest('priyaUid', connectionId)
  assert.equal(result.status, 'rejected')
  assert.equal(connection.status, 'rejected')
})
