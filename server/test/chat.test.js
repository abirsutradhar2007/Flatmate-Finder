import assert from 'node:assert/strict'
import test from 'node:test'
import { firestore } from '../src/config/firebase.js'
import Connection from '../src/models/connection.model.js'
import UserProfile from '../src/models/userProfile.model.js'
import { getChat, listChats } from '../src/services/chat.service.js'

const userA = 'rahulUid'
const userB = 'priyaUid'
const unrelatedUser = 'otherUid'
const conversationIdA = '507f1f77bcf86cd799439011'
const conversationIdB = '507f1f77bcf86cd799439012'

function makeConnection(connectionId, senderUid, receiverUid) {
  return {
    _id: { toString: () => connectionId },
    conversationId: connectionId,
    senderUid,
    receiverUid,
    status: 'accepted',
  }
}

function makeConversation(connectionId, participants, data = {}) {
  return {
    id: connectionId,
    data: () => ({
      connectionId,
      participants,
      lastMessage: null,
      lastMessageAt: null,
      createdAt: new Date('2027-01-01T00:00:00.000Z'),
      ...data,
    }),
  }
}

function mockFirestore(t, documents, singleDocument) {
  let storedDocument = singleDocument
  t.mock.method(firestore, 'collection', (collectionName) => {
    assert.equal(collectionName, 'conversations')
    return {
      where(field, operator, value) {
        assert.equal(field, 'participants')
        assert.equal(operator, 'array-contains')
        assert.equal(value, userA)
        return {
          async get() {
            return { docs: documents }
          },
        }
      },
      doc(id) {
        return {
          async get() {
            return storedDocument?.id === id
              ? { exists: true, data: storedDocument.data }
              : { exists: false }
          },
        }
      },
    }
  })
  return {
    setDocument(document) {
      storedDocument = document
    },
  }
}

function mockChatListModels(t, connections, profiles) {
  t.mock.method(Connection, 'find', () => ({
    select() {
      return this
    },
    async lean() {
      return connections
    },
  }))
  t.mock.method(UserProfile, 'find', () => ({
    select() {
      return this
    },
    async lean() {
      return profiles
    },
  }))
}

function profile(firebaseUid, overrides = {}) {
  return {
    firebaseUid,
    name: `Name ${firebaseUid}`,
    age: 25,
    occupation: 'Designer',
    city: 'toronto',
    preferredLocations: ['midtown'],
    budgetMin: 700,
    budgetMax: 1000,
    email: 'private@example.test',
    ...overrides,
  }
}

test('chat list returns accepted participant conversations, sorted and paginated without messages', async (t) => {
  const documents = [
    makeConversation(conversationIdB, [userA, unrelatedUser], {
      lastMessage: 'Recent message',
      lastMessageAt: { toMillis: () => 2000 },
      createdAt: new Date('2027-01-02T00:00:00.000Z'),
    }),
    makeConversation(conversationIdA, [userA, userB], {
      createdAt: new Date('2027-01-03T00:00:00.000Z'),
    }),
  ]
  const connections = [
    makeConnection(conversationIdA, userA, userB),
    makeConnection(conversationIdB, userA, unrelatedUser),
  ]
  mockFirestore(t, documents)
  mockChatListModels(t, connections, [
    profile(userB),
    profile(unrelatedUser),
  ])

  const pageOne = await listChats(userA, 1, 1)
  const pageTwo = await listChats(userA, 2, 1)

  assert.equal(pageOne.chats[0].conversationId, conversationIdB)
  assert.equal(pageOne.chats[0].lastMessage, 'Recent message')
  assert.equal(
    pageOne.chats[0].lastMessageAt,
    new Date(2000).toISOString(),
  )
  assert.equal(pageOne.chats[0].otherParticipant.userId, unrelatedUser)
  assert.equal('email' in pageOne.chats[0].otherParticipant, false)
  assert.equal(pageTwo.chats[0].conversationId, conversationIdA)
  assert.equal(pageOne.pagination.total, 2)
  assert.equal(pageOne.pagination.totalPages, 2)
})

test('single chat returns metadata only for an accepted conversation participant', async (t) => {
  const document = makeConversation(conversationIdA, [userA, userB], {
    lastMessage: 'Hello',
    lastMessageAt: { toMillis: () => 5000 },
  })
  mockFirestore(t, [], document)
  t.mock.method(Connection, 'findOne', () => ({
    async lean() {
      return makeConnection(conversationIdA, userA, userB)
    },
  }))
  t.mock.method(UserProfile, 'findOne', () => ({
    select() {
      return this
    },
    async lean() {
      return profile(userB)
    },
  }))

  const chat = await getChat(userA, conversationIdA)
  assert.equal(chat.connectionId, conversationIdA)
  assert.equal(chat.otherParticipant.userId, userB)
  assert.equal(chat.lastMessage, 'Hello')
  assert.equal(chat.lastMessageAt, new Date(5000).toISOString())
  assert.equal('messages' in chat, false)
})

test('single chat hides missing conversations and denies unrelated callers', async (t) => {
  const firestoreState = mockFirestore(t, [], null)
  await assert.rejects(
    getChat(userA, conversationIdA),
    (error) => error.statusCode === 404,
  )

  const document = makeConversation(conversationIdA, [userA, userB])
  firestoreState.setDocument(document)

  await assert.rejects(
    getChat(unrelatedUser, conversationIdA),
    (error) => error.statusCode === 403,
  )
})

test('single chat requires a matching accepted MongoDB connection', async (t) => {
  const document = makeConversation(conversationIdA, [userA, userB])
  mockFirestore(t, [], document)
  t.mock.method(Connection, 'findOne', () => ({
    async lean() {
      return null
    },
  }))

  await assert.rejects(
    getChat(userA, conversationIdA),
    (error) => error.statusCode === 404,
  )
})
