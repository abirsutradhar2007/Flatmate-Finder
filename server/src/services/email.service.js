import nodemailer from 'nodemailer'
import { config } from '../config/env.js'
import { auth } from '../config/firebase.js'

let cachedTransporter = null
let warnedNotConfigured = false

const typeMeta = {
  connection_request: {
    subject: (actorName) => `Flatmate Finder: ${actorName} sent you a request`,
    ctaLabel: 'Review request',
    badge: 'New Request',
  },
  connection_accepted: {
    subject: (actorName) => `Flatmate Finder: ${actorName} accepted your request`,
    ctaLabel: 'Open chat',
    badge: 'Match Accepted',
  },
  chat_message: {
    subject: (actorName) => `Flatmate Finder: New message from ${actorName}`,
    ctaLabel: 'Reply in chat',
    badge: 'New Message',
  },
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function isEmailConfigured() {
  return Boolean(config.SMTP_USER && config.SMTP_PASS)
}

function getTransporter() {
  if (!isEmailConfigured()) {
    return null
  }
  if (!cachedTransporter) {
    const port = config.SMTP_PORT ?? 465
    const secure = config.SMTP_SECURE
      ? config.SMTP_SECURE === 'true'
      : port === 465

    cachedTransporter = nodemailer.createTransport({
      host: config.SMTP_HOST || 'smtp.gmail.com',
      port,
      secure,
      auth: {
        user: config.SMTP_USER,
        pass: config.SMTP_PASS,
      },
    })
  }
  return cachedTransporter
}

export function buildNotificationEmail({
  actorName = 'Someone',
  type = 'connection_request',
  message,
  link = '/discover',
}) {
  const safeActor = actorName?.trim() || 'Someone'
  const meta = typeMeta[type] ?? typeMeta.connection_request
  const baseUrl = config.CLIENT_URL.replace(/\/+$/, '')
  const safePath = typeof link === 'string' && link.startsWith('/') ? link : '/discover'
  const actionUrl = `${baseUrl}${safePath}`
  const subject = meta.subject(safeActor)

  const text = [
    'Hi,',
    '',
    message,
    '',
    `${meta.ctaLabel}: ${actionUrl}`,
    '',
    '— Flatmate Finder',
  ].join('\n')

  const html = `
<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#F6F4D2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#51211D;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;border:1px solid #e6dfd0;overflow:hidden;">
      <tr>
        <td style="padding:20px 24px;background:#A44A3F;color:#F6F4D2;">
          <strong style="font-size:18px;letter-spacing:-0.01em;">Flatmate Finder</strong>
          <span style="float:right;background:rgba(246,244,210,0.2);color:#F6F4D2;font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;text-transform:uppercase;">
            ${escapeHtml(meta.badge)}
          </span>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <p style="margin:0 0 10px;font-size:14px;color:#70463F;">Hi there,</p>
          <p style="margin:0 0 20px;font-size:16px;line-height:1.5;font-weight:600;color:#A44A3F;">
            ${escapeHtml(message)}
          </p>
          <a href="${escapeHtml(actionUrl)}" style="display:inline-block;background:#F19C79;color:#51211D;text-decoration:none;font-size:14px;font-weight:700;padding:12px 22px;border-radius:12px;">
            ${escapeHtml(meta.ctaLabel)}
          </a>
        </td>
      </tr>
      <tr>
        <td style="padding:14px 24px;border-top:1px solid #f0ead8;font-size:12px;color:#70463F;">
          You received this message because you have an account on Flatmate Finder.
        </td>
      </tr>
    </table>
  </body>
</html>`.trim()

  return { subject, text, html, actionUrl }
}

export async function sendNotificationEmailSafely({
  recipientUid,
  actorName,
  type,
  message,
  link,
}, dependencies = {}) {
  const getTransporterFn = dependencies.getTransporter ?? getTransporter
  const getUserFn = dependencies.getUser ?? ((uid) => auth.getUser(uid))

  const transporter = getTransporterFn()
  if (!transporter) {
    if (!warnedNotConfigured && process.env.NODE_ENV !== 'test') {
      warnedNotConfigured = true
      console.info('Email notifications skipped: set SMTP_USER and SMTP_PASS in server/.env to deliver Gmail alerts.')
    }
    return { sent: false, reason: 'not_configured' }
  }

  if (!recipientUid) {
    return { sent: false, reason: 'missing_recipient' }
  }

  try {
    const userRecord = await getUserFn(recipientUid)
    const recipientEmail = userRecord?.email?.trim()
    if (!recipientEmail) {
      return { sent: false, reason: 'missing_email' }
    }

    const { subject, text, html } = buildNotificationEmail({
      actorName,
      type,
      message,
      link,
    })

    await transporter.sendMail({
      from: config.SMTP_FROM || `Flatmate Finder <${config.SMTP_USER}>`,
      to: recipientEmail,
      subject,
      text,
      html,
    })

    return { sent: true, to: recipientEmail }
  } catch (error) {
    console.error('Failed to send notification email:', error.message)
    return { sent: false, reason: 'send_failed' }
  }
}
