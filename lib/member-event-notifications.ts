import { createTransport } from 'nodemailer'
import { prisma } from '@/lib/prisma'

type EventEmailRecipient = { id: string; email: string }
type CrewEvent = { id: string; title: string; description: string | null; startAt: Date; endAt: Date }

const EMAIL_BATCH_SIZE = 10
const EMAIL_BATCH_DELAY_MS = 1000

function wait(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

function emailFailureMessage(error: unknown) {
  const message = error instanceof Error ? error.message : 'Email delivery failed.'
  return message.replace(/[\r\n]/g, ' ').slice(0, 500)
}

async function saveDelivery(eventId: string, email: string, status: 'SENT' | 'FAILED', error?: string) {
  await prisma.eventEmailLog.upsert({
    where: { eventId_email: { eventId, email } },
    create: {
      eventId,
      email,
      status,
      error: error || null,
      sentAt: status === 'SENT' ? new Date() : null
    },
    update: {
      status,
      error: error || null,
      sentAt: status === 'SENT' ? new Date() : null
    }
  })
}

export async function sendEventEmails(event: CrewEvent, recipients: EventEmailRecipient[]) {
  const gmailUser = process.env.GMAIL_USER?.trim()
  const gmailPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, '')
  if (!gmailUser || !gmailPassword) return

  const transport = createTransport({
    service: 'gmail',
    auth: {
      user: gmailUser,
      pass: gmailPassword
    }
  })

  for (let start = 0; start < recipients.length; start += EMAIL_BATCH_SIZE) {
    const batch = recipients.slice(start, start + EMAIL_BATCH_SIZE)
    await Promise.all(batch.map(async (recipient) => {
      try {
        await transport.sendMail({
          from: `"Panthera Rover Crew" <${gmailUser}>`,
          to: recipient.email,
          subject: `New crew event: ${event.title}`,
          text: [
            `A new Panthera Rover Crew event has been scheduled: ${event.title}`,
            `Starts: ${event.startAt.toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })}`,
            `Ends: ${event.endAt.toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })}`,
            event.description ? `\n${event.description}` : '',
            '\nSign in to the Panthera Rover Crew portal for details.'
          ].join('\n'),
          html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:24px auto;padding:24px;border:1px solid #dce5ec;border-radius:12px;color:#122435"><p style="color:#287fba;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase">Panthera Rover Crew</p><h1 style="font-size:22px">${escapeHtml(event.title)}</h1><p><strong>Starts:</strong> ${escapeHtml(event.startAt.toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' }))}</p><p><strong>Ends:</strong> ${escapeHtml(event.endAt.toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' }))}</p>${event.description ? `<p>${escapeHtml(event.description)}</p>` : ''}<p>Sign in to the Panthera Rover Crew portal for details.</p></div>`
        })
        await saveDelivery(event.id, recipient.email, 'SENT')
      } catch (error) {
        const message = emailFailureMessage(error)
        console.error('event email delivery failed', { eventId: event.id, recipientId: recipient.id, error: message })
        try {
          await saveDelivery(event.id, recipient.email, 'FAILED', message)
        } catch (logError) {
          console.error('event email failure log could not be saved', { eventId: event.id, recipientId: recipient.id, error: logError })
        }
      }
    }))

    if (start + EMAIL_BATCH_SIZE < recipients.length) await wait(EMAIL_BATCH_DELAY_MS)
  }
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character] || character)
}
