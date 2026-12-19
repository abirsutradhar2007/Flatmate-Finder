import assert from 'node:assert/strict'
import test from 'node:test'
import Connection from '../src/models/connection.model.js'
import Notification from '../src/models/notification.model.js'
import UserProfile from '../src/models/userProfile.model.js'
import {
  messageNotificationSchema,
  notificationParamsSchema,
  notificationQuerySchema,
  pushSubscriptionSchema,
  removePushSubscriptionSchema,
} from '../src/schemas/notification.schema.js'
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notifyNewMessage,
} from '../src/services/notification.service.js'

const sampleId = '507f1f77bcf86cd799439011'
const conversationId = '507f1f77bcf86cd799439012'

test('notification schemas validate IDs, limits, and message previews', () => {
  assert.deepEqual(notificationQuerySchema.parse({}), { limit: 20 })
  assert.equal(notificationQuerySchema.safeParse({ limit: '51' }).success, false)
  assert.equal(notificationParamsSchema.safeParse({ notificationId: sampleId }).success, true)
  assert.equal(notificationParamsSchema.safeParse({ notificationId: 'bad-id' }).success, false)
  assert.equal(messageNotificationSchema.safeParse({
    conversationId,
    preview: 'Hey there!',
  }).success, true)
  assert.equal(messageNotificationSchema.safeParse({
    conversationId,
    preview: 'x'.repeat(121),
  }).success, false)
  assert.equal(pushSubscriptionSchema.safeParse({
    endpoint: 'https://fcm.googleapis.com/fcm/send/sample-token',
    expirationTime: null,
    keys: {
      p256dh: 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U',
      auth: 'tBHItJI5svbpez7KI4CCXg',
    },
  }).success, true)
  assert.equal(pushSubscriptionSchema.safeParse({
    endpoint: 'not-a-url',
    keys: { p256dh: 'short', auth: 'x' },
  }).success, false)
  assert.equal(removePushSubscriptionSchema.safeParse({
    endpoint: 'https://fcm.googleapis.com/fcm/send/sample-token',
  }).success, true)
})

test('listNotifications returns only unread sorted public notifications and unread count', async (t) => {
  let queriedFilter = null
  t.mock.method(Notification, 'find', (filter) => {
    queriedFilter = filter
    return {
      sort() {
        return this
      },
      limit() {
        return this
      },
      async lean() {
        return [{
          _id: { toString: () => sampleId },
          type: 'connection_request',
          actorUid: 'sender-1',
          actorName: 'Abir',
          message: 'Abir sent you a connection request.',
          link: '/requests',
          read: false,
          createdAt: new Date('2027-01-01T10:00:00.000Z'),
        }]
      },
    }
  })
  t.mock.method(Notification, 'countDocuments', async () => 1)

  const result = await listNotifications('receiver-1', 20)
  assert.deepEqual(queriedFilter, { recipientUid: 'receiver-1', read: false })
  assert.equal(result.unreadCount, 1)
  assert.equal(result.notifications.length, 1)
  assert.equal(result.notifications[0].notificationId, sampleId)
  assert.equal(result.notifications[0].read, false)
  assert.equal('recipientUid' in result.notifications[0], false)
})

test('markNotificationRead enforces ownership and returns 404 when missing', async (t) => {
  let calls = 0
  t.mock.method(Notification, 'findOneAndUpdate', () => ({
    async lean() {
      calls += 1
      return calls === 1
        ? null
        : {
          _id: { toString: () => sampleId },
          type: 'chat_message',
          actorName: 'Rahul',
          message: 'Rahul sent you a message.',
          link: `/chats/${conversationId}`,
          read: true,
          createdAt: new Date('2027-01-01T10:00:00.000Z'),
        }
    },
  }))
  t.mock.method(Notification, 'countDocuments', async () => 0)

  await assert.rejects(
    markNotificationRead('wrong-user', sampleId),
    (error) => error.statusCode === 404,
  )

  const updated = await markNotificationRead('receiver-1', sampleId)
  assert.equal(updated.notification.read, true)
  assert.equal(updated.unreadCount, 0)
})

test('markAllNotificationsRead clears unread count for the recipient', async (t) => {
  t.mock.method(Notification, 'updateMany', async (filter, update) => {
    assert.deepEqual(filter, { recipientUid: 'receiver-1', read: false })
    assert.deepEqual(update, { $set: { read: true } })
    return { modifiedCount: 3 }
  })

  const result = await markAllNotificationsRead('receiver-1')
  assert.deepEqual(result, { modifiedCount: 3, unreadCount: 0 })
})

test('notifyNewMessage validates participant membership and notifies the other user', async (t) => {
  let capturedDoc = null
  t.mock.method(Connection, 'findOne', () => ({
    async lean() {
      return {
        _id: { toString: () => conversationId },
        conversationId,
        senderUid: 'alice',
        receiverUid: 'bob',
        status: 'accepted',
      }
    },
  }))
  t.mock.method(UserProfile, 'findOne', () => ({
    select() {
      return this
    },
    async lean() {
      return { name: 'Alice' }
    },
  }))
  t.mock.method(Notification, 'create', async (doc) => {
    capturedDoc = doc
    return {
      _id: { toString: () => sampleId },
      ...doc,
      createdAt: new Date('2027-01-01T12:00:00.000Z'),
    }
  })

  await assert.rejects(
    notifyNewMessage('stranger', { conversationId, preview: 'Hi' }),
    (error) => error.statusCode === 403,
  )

  const created = await notifyNewMessage('alice', {
    conversationId,
    preview: 'Hey Bob, free tomorrow?',
  })
  assert.equal(capturedDoc.recipientUid, 'bob')
  assert.equal(capturedDoc.actorUid, 'alice')
  assert.equal(created.type, 'chat_message')
  assert.equal(created.message, 'Alice sent you a message: "Hey Bob, free tomorrow?"')
  assert.equal(created.link, `/chats/${conversationId}`)
})
