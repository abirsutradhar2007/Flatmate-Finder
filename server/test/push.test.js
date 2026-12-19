import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildPushPayload,
  sendPushNotificationSafely,
} from '../src/services/push.service.js'

test('buildPushPayload formats WhatsApp-style title, body, tag, and safe URL', () => {
  const raw = buildPushPayload({
    notificationId: '507f1f77bcf86cd799439011',
    actorName: 'Rahul',
    type: 'connection_request',
    message: 'Rahul sent you a connection request.',
    link: '/requests',
  })
  const parsed = JSON.parse(raw)
  assert.equal(parsed.title, 'Rahul sent a request')
  assert.equal(parsed.body, 'Rahul sent you a connection request.')
  assert.equal(parsed.url, '/requests')
  assert.equal(parsed.tag, 'ff-507f1f77bcf86cd799439011')
})

test('sendPushNotificationSafely delivers to active devices and prunes expired subscriptions', async () => {
  const delivered = []
  const removed = []

  const result = await sendPushNotificationSafely(
    {
      recipientUid: 'receiver-1',
      notificationId: 'notif-123',
      actorName: 'Priya',
      type: 'connection_accepted',
      message: 'Priya accepted your connection request. You can chat now!',
      link: '/chats/507f1f77bcf86cd799439012',
    },
    {
      findSubscriptions: async () => [
        {
          _id: 'sub-ok',
          endpoint: 'https://push.example.test/ok',
          keys: { p256dh: 'key-1', auth: 'auth-1' },
        },
        {
          _id: 'sub-gone',
          endpoint: 'https://push.example.test/expired',
          keys: { p256dh: 'key-2', auth: 'auth-2' },
        },
      ],
      removeSubscription: async (id) => {
        removed.push(id)
      },
      sendNotification: async (sub, payload) => {
        if (sub.endpoint.endsWith('/expired')) {
          const error = new Error('Gone')
          error.statusCode = 410
          throw error
        }
        delivered.push({ sub, payload: JSON.parse(payload) })
      },
    },
  )

  assert.deepEqual(result, { sent: 1, failed: 1, removed: 1 })
  assert.equal(delivered.length, 1)
  assert.equal(delivered[0].payload.title, 'Priya accepted your request')
  assert.deepEqual(removed, ['sub-gone'])
})
