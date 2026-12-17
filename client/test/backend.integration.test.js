import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { deleteApp, initializeApp } from 'firebase/app'
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
} from 'firebase/auth'
import {
  addDoc,
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore'

const mongoTestUri = process.env.MONGODB_TEST_URI

if (!mongoTestUri) {
  throw new Error('Set MONGODB_TEST_URI to a dedicated test database before running E2E tests')
}

const databaseName = new URL(mongoTestUri).pathname.replace(/^\/+/, '')
if (!/test/i.test(databaseName)) {
  throw new Error('MONGODB_TEST_URI must name a database containing "test"')
}

process.env.MONGODB_URI = mongoTestUri
process.env.FIREBASE_PROJECT_ID = 'demo-flatmate-finder'
process.env.FIREBASE_CLIENT_EMAIL ||= 'emulator@example.test'
process.env.FIREBASE_PRIVATE_KEY ||= 'emulator-only-unused'
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'
process.env.PORT ||= '5000'
process.env.CLIENT_URL ||= 'http://localhost:5173'
process.env.NODE_ENV = 'test'

const profileData = (name) => ({
  name,
  age: 27,
  occupation: 'Designer',
  city: 'toronto',
  preferredLocations: ['toronto'],
  budgetMin: 700,
  budgetMax: 1400,
  foodPreference: 'no_preference',
  smoking: 'no',
  cleanliness: 'moderate',
  moveInDate: '2027-01-01',
})

async function createEmulatorUser(email, appName) {
  const app = initializeApp({
    apiKey: 'fake-api-key',
    authDomain: 'localhost',
    projectId: 'demo-flatmate-finder',
  }, appName)
  const auth = getAuth(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  const credential = await createUserWithEmailAndPassword(
    auth,
    email,
    `Flatmate-${randomUUID()}-Pass1`,
  )
  const db = getFirestore(app)
  connectFirestoreEmulator(db, '127.0.0.1', 8080)

  return {
    app,
    auth,
    db,
    uid: credential.user.uid,
    async token() {
      return credential.user.getIdToken()
    },
  }
}

async function apiRequest(baseUrl, path, { token, method = 'GET', body } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })

  const data = await response.json()
  return { status: response.status, data }
}

function waitForMessageCount(db, conversationId, minimumCount) {
  return new Promise((resolve, reject) => {
    const messagesQuery = query(
      collection(db, 'conversations', conversationId, 'messages'),
      orderBy('createdAt', 'asc'),
    )
    let unsubscribe
    const timeout = setTimeout(() => {
      unsubscribe()
      reject(new Error(`Timed out waiting for ${minimumCount} chat messages`))
    }, 10000)

    unsubscribe = onSnapshot(messagesQuery, (snapshot) => {
      if (snapshot.size >= minimumCount) {
        clearTimeout(timeout)
        unsubscribe()
        resolve(snapshot.docs.map((message) => message.data()))
      }
    }, (error) => {
      clearTimeout(timeout)
      unsubscribe()
      reject(error)
    })
  })
}

test('emulator E2E covers profiles, connections, chat rules, and availability lifecycle', async (t) => {
  const [{ default: app }, { connectDatabase }, { default: mongoose }, { default: UserProfile }, { default: Connection }, { firestore }] =
    await Promise.all([
      import('../../server/src/app.js'),
      import('../../server/src/config/database.js'),
      import('mongoose'),
      import('../../server/src/models/userProfile.model.js'),
      import('../../server/src/models/connection.model.js'),
      import('../../server/src/config/firebase.js'),
    ])

  await connectDatabase()
  await mongoose.connection.dropDatabase()
  await Promise.all([UserProfile.init(), Connection.init()])

  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const baseUrl = `http://127.0.0.1:${server.address().port}`
  const runId = randomUUID()
  const users = []
  let conversationId

  t.after(async () => {
    if (conversationId) {
      const messages = await firestore.collection('conversations')
        .doc(conversationId)
        .collection('messages')
        .get()
      await Promise.all(messages.docs.map((message) => message.ref.delete()))
      await firestore.collection('conversations').doc(conversationId).delete()
    }

    for (const user of users) {
      if (user.auth.currentUser) {
        await deleteUser(user.auth.currentUser)
      }
      await deleteApp(user.app)
    }

    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve())
    })
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  })

  const userA = await createEmulatorUser(`a-${runId}@example.test`, `integration-a-${runId}`)
  users.push(userA)
  const userB = await createEmulatorUser(`b-${runId}@example.test`, `integration-b-${runId}`)
  users.push(userB)
  const userC = await createEmulatorUser(`c-${runId}@example.test`, `integration-c-${runId}`)
  users.push(userC)

  const tokenA = await userA.token()
  const tokenB = await userB.token()
  const tokenC = await userC.token()

  const unauthenticated = await apiRequest(baseUrl, '/api/connections/outgoing')
  assert.equal(unauthenticated.status, 401)

  for (const [user, token, name] of [
    [userA, tokenA, 'Aarav Integration'],
    [userB, tokenB, 'Bela Integration'],
    [userC, tokenC, 'Cyrus Integration'],
  ]) {
    const created = await apiRequest(baseUrl, '/api/profiles', {
      token,
      method: 'POST',
      body: profileData(name),
    })
    assert.equal(created.status, 201, created.data.message)
    assert.equal(created.data.data.firebaseUid, user.uid)
  }

  const discoverBeforeFound = await apiRequest(baseUrl, '/api/discover', { token: tokenC })
  assert.equal(discoverBeforeFound.status, 200)
  assert.ok(discoverBeforeFound.data.data.users.some((profile) => profile.userId === userA.uid))

  const outgoingBeforeAccept = await apiRequest(
    baseUrl,
    '/api/connections/outgoing',
    { token: tokenA },
  )
  assert.equal(outgoingBeforeAccept.status, 200)
  assert.equal(outgoingBeforeAccept.data.data.pagination.total, 0)

  const spoofedRequest = await apiRequest(baseUrl, '/api/connections', {
    token: tokenA,
    method: 'POST',
    body: { senderUid: userC.uid, receiverUid: userB.uid },
  })
  assert.equal(spoofedRequest.status, 400)

  const sentRequest = await apiRequest(baseUrl, '/api/connections', {
    token: tokenA,
    method: 'POST',
    body: { receiverUid: userB.uid },
  })
  assert.equal(sentRequest.status, 201, sentRequest.data.message)
  const connectionId = sentRequest.data.data.connectionId

  const incoming = await apiRequest(baseUrl, '/api/connections/incoming', { token: tokenB })
  const outgoing = await apiRequest(baseUrl, '/api/connections/outgoing', { token: tokenA })
  assert.equal(incoming.data.data.pagination.total, 1)
  assert.equal(incoming.data.data.requests[0].user.userId, userA.uid)
  assert.equal(outgoing.data.data.pagination.total, 1)
  assert.equal(outgoing.data.data.requests[0].user.userId, userB.uid)

  const accepted = await apiRequest(baseUrl, `/api/connections/${connectionId}/accept`, {
    token: tokenB,
    method: 'POST',
  })
  assert.equal(accepted.status, 200, accepted.data.message)
  conversationId = accepted.data.data.conversationId
  assert.equal(conversationId, connectionId)

  const repeatedAcceptance = await apiRequest(
    baseUrl,
    `/api/connections/${connectionId}/accept`,
    { token: tokenB, method: 'POST' },
  )
  assert.equal(repeatedAcceptance.status, 200)
  assert.equal(await Connection.countDocuments({ pairKey: [userA.uid, userB.uid].sort().join('_') }), 1)

  const conversationRef = firestore.collection('conversations').doc(conversationId)
  const storedConversation = await conversationRef.get()
  assert.equal(storedConversation.exists, true)
  assert.deepEqual(new Set(storedConversation.data().participants), new Set([userA.uid, userB.uid]))
  const participantConversations = await firestore.collection('conversations')
    .where('participants', 'array-contains', userA.uid)
    .get()
  assert.equal(participantConversations.size, 1)

  for (const [token, uid] of [[tokenA, userA.uid], [tokenB, userB.uid]]) {
    const chat = await apiRequest(baseUrl, `/api/chats/${conversationId}`, { token })
    assert.equal(chat.status, 200, chat.data.message)
    assert.equal(chat.data.data.otherParticipant.userId === uid, false)
  }
  const deniedApiChat = await apiRequest(baseUrl, `/api/chats/${conversationId}`, { token: tokenC })
  assert.equal(deniedApiChat.status, 403)

  const conversationPath = doc(userA.db, 'conversations', conversationId)
  assert.equal((await getDoc(conversationPath)).exists(), true)
  assert.equal((await getDoc(doc(userB.db, 'conversations', conversationId))).exists(), true)
  await assert.rejects(getDoc(doc(userC.db, 'conversations', conversationId)))
  await assert.rejects(getDocs(collection(userC.db, 'conversations', conversationId, 'messages')))
  await assert.rejects(setDoc(doc(userC.db, 'conversations', 'client-created'), {
    participants: [userC.uid],
    connectionId: 'client-created',
  }))
  await assert.rejects(updateDoc(conversationPath, { participants: [userA.uid, userC.uid] }))

  const messagesPathA = collection(userA.db, 'conversations', conversationId, 'messages')
  const messagesPathB = collection(userB.db, 'conversations', conversationId, 'messages')
  const messagesA = waitForMessageCount(userA.db, conversationId, 2)
  const messagesB = waitForMessageCount(userB.db, conversationId, 2)
  const firstMessage = await addDoc(messagesPathA, {
    senderId: userA.uid,
    text: 'Hello from A',
    createdAt: serverTimestamp(),
  })
  await addDoc(messagesPathB, {
    senderId: userB.uid,
    text: 'Hello from B',
    createdAt: serverTimestamp(),
  })
  const [visibleToA, visibleToB] = await Promise.all([messagesA, messagesB])
  assert.equal(visibleToA.length, 2)
  assert.equal(visibleToB.length, 2)
  assert.deepEqual(new Set(visibleToA.map((message) => message.senderId)), new Set([userA.uid, userB.uid]))
  await assert.rejects(addDoc(messagesPathC(userC.db, conversationId), {
    senderId: userC.uid,
    text: 'Unauthorized',
    createdAt: serverTimestamp(),
  }))
  await assert.rejects(addDoc(messagesPathA, {
    senderId: userB.uid,
    text: 'Impersonation',
    createdAt: serverTimestamp(),
  }))
  await assert.rejects(addDoc(messagesPathA, {
    senderId: userA.uid,
    text: '   ',
    createdAt: serverTimestamp(),
  }))
  await assert.rejects(addDoc(messagesPathA, {
    senderId: userA.uid,
    text: 'x'.repeat(2001),
    createdAt: serverTimestamp(),
  }))
  await assert.rejects(addDoc(messagesPathA, {
    senderId: userA.uid,
    text: 'Unexpected field',
    createdAt: serverTimestamp(),
    extra: true,
  }))
  await assert.rejects(updateDoc(firstMessage, { text: 'Edited' }))
  await assert.rejects(deleteDoc(firstMessage))

  const found = await apiRequest(baseUrl, '/api/profiles/me/availability', {
    token: tokenA,
    method: 'PATCH',
    body: { availabilityStatus: 'found' },
  })
  assert.equal(found.status, 200)
  assert.equal(found.data.data.availabilityStatus, 'found')

  const discoverAfterFound = await apiRequest(baseUrl, '/api/discover', { token: tokenC })
  assert.equal(discoverAfterFound.status, 200)
  assert.equal(discoverAfterFound.data.data.users.some((profile) => profile.userId === userA.uid), false)
  const searchAfterFound = await apiRequest(
    baseUrl,
    `/api/search/users?q=${encodeURIComponent('Aarav')}`,
    { token: tokenC },
  )
  assert.equal(searchAfterFound.status, 200)
  assert.equal(searchAfterFound.data.data.users.some((profile) => profile.userId === userA.uid), false)

  const incomingToFoundUser = await apiRequest(baseUrl, '/api/connections', {
    token: tokenC,
    method: 'POST',
    body: { receiverUid: userA.uid },
  })
  assert.equal(incomingToFoundUser.status, 409)
  const outgoingFromFoundUser = await apiRequest(baseUrl, '/api/connections', {
    token: tokenA,
    method: 'POST',
    body: { receiverUid: userC.uid },
  })
  assert.equal(outgoingFromFoundUser.status, 409)

  const stillAccepted = await Connection.findOne({ _id: connectionId }).lean()
  assert.equal(stillAccepted.status, 'accepted')
  assert.equal(stillAccepted.conversationId, conversationId)
  const existingChat = await apiRequest(baseUrl, '/api/chats', { token: tokenA })
  assert.equal(existingChat.status, 200)
  assert.equal(existingChat.data.data.chats.some((chat) => chat.conversationId === conversationId), true)

  await addDoc(messagesPathB, {
    senderId: userB.uid,
    text: 'Still available after found',
    createdAt: serverTimestamp(),
  })
  const messagesAfterFound = await getDocs(query(messagesPathA, orderBy('createdAt', 'asc')))
  assert.equal(messagesAfterFound.size, 3)

  const reactivated = await apiRequest(baseUrl, '/api/profiles/me/availability', {
    token: tokenA,
    method: 'PATCH',
    body: { availabilityStatus: 'active' },
  })
  assert.equal(reactivated.status, 200)
  assert.equal(reactivated.data.data.availabilityStatus, 'active')
  const searchAfterReactivation = await apiRequest(
    baseUrl,
    `/api/search/users?q=${encodeURIComponent('aarav')}`,
    { token: tokenC },
  )
  assert.equal(searchAfterReactivation.status, 200)
  assert.ok(searchAfterReactivation.data.data.users.some((profile) => profile.userId === userA.uid))
  const requestAfterReactivation = await apiRequest(baseUrl, '/api/connections', {
    token: tokenC,
    method: 'POST',
    body: { receiverUid: userA.uid },
  })
  assert.equal(requestAfterReactivation.status, 201)
})

function messagesPathC(db, conversationId) {
  return collection(db, 'conversations', conversationId, 'messages')
}
