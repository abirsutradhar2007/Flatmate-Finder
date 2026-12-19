import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildNotificationEmail,
  sendNotificationEmailSafely,
} from '../src/services/email.service.js'

test('buildNotificationEmail creates clean message text, HTML escaping, and action link', () => {
  const email = buildNotificationEmail({
    actorName: 'Abir <script>',
    type: 'connection_request',
    message: 'Abir <script> sent you a connection request.',
    link: '/requests',
  })

  assert.equal(email.subject, 'Flatmate Finder: Abir <script> sent you a request')
  assert.ok(email.text.includes('Abir <script> sent you a connection request.'))
  assert.ok(email.text.includes('/requests'))
  assert.ok(!email.html.includes('<script>'))
  assert.ok(email.html.includes('Abir &lt;script&gt; sent you a connection request.'))
})

test('sendNotificationEmailSafely skips gracefully when SMTP is not configured', async () => {
  const result = await sendNotificationEmailSafely({
    recipientUid: 'uid-1',
    actorName: 'Rahul',
    type: 'chat_message',
    message: 'Rahul sent you a message: "Hi!"',
    link: '/chats/507f1f77bcf86cd799439011',
  }, {
    getTransporter: () => null,
  })

  assert.deepEqual(result, { sent: false, reason: 'not_configured' })
})

test('sendNotificationEmailSafely looks up registered email and dispatches formatted message', async () => {
  let sentPayload = null
  const result = await sendNotificationEmailSafely({
    recipientUid: 'uid-bob',
    actorName: 'Alice',
    type: 'connection_accepted',
    message: 'Alice accepted your connection request. You can chat now!',
    link: '/chats/507f1f77bcf86cd799439012',
  }, {
    getTransporter: () => ({
      async sendMail(payload) {
        sentPayload = payload
      },
    }),
    getUser: async (uid) => {
      assert.equal(uid, 'uid-bob')
      return { email: 'bob@gmail.com' }
    },
  })

  assert.deepEqual(result, { sent: true, to: 'bob@gmail.com' })
  assert.equal(sentPayload.to, 'bob@gmail.com')
  assert.equal(sentPayload.subject, 'Flatmate Finder: Alice accepted your request')
  assert.ok(sentPayload.text.includes('Alice accepted your connection request. You can chat now!'))
  assert.ok(sentPayload.html.includes('Open chat'))
})
