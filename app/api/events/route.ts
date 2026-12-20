import { after, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { z } from 'zod'
import { authOptions } from '@/app/lib/auth'
import { prisma } from '@/lib/prisma'
import { permissionError } from '@/lib/permissions'
import { isSameOriginRequest } from '@/lib/security'
import { sendEventEmails } from '@/lib/member-event-notifications'

export const maxDuration = 300

const eventFields = {
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(5000).nullable().optional(),
  tag: z.string().trim().max(80).nullable().optional(),
  startAt: z.coerce.date(),
  endAt: z.preprocess(
    (value) => value === '' || value === null ? undefined : value,
    z.coerce.date().optional()
  )
}

const createEventSchema = z.object(eventFields).strict().refine(
  (event) => !event.endAt || event.endAt >= event.startAt,
  { message: 'End date must be on or after the start date.', path: ['endAt'] }
)

const updateEventSchema = z.object({
  id: z.string().uuid(),
  ...Object.fromEntries(Object.entries(eventFields).map(([key, schema]) => [key, schema.optional()]))
}).strict()

const deleteEventSchema = z.object({ id: z.string().uuid() }).strict()

function sameOrigin(request: Request) {
  return isSameOriginRequest(
    request.headers.get('origin') || undefined,
    request.headers.get('host') || undefined
  )
}

async function memberRole(request: Request) {
  const session = await getServerSession(authOptions)
  const role = (session as any)?.user?.role
  const denial = permissionError(role, 'events.manage')
  if (denial) return { denial }
  if (!sameOrigin(request)) return { denial: { status: 403, message: 'Cross-origin request blocked' } }
  const user = (session as any)?.user
  if (!user?.id) return { denial: { status: 401, message: 'Unauthorized' } }
  return { denial: null, email: user.email as string | undefined, userId: user.id as string }
}

async function scheduleEventNotifications(event: {
  id: string
  title: string
  description: string | null
  startAt: Date
  endAt: Date
}, senderId: string) {
  const recipients = await prisma.user.findMany({
    where: {
      membershipStatus: { equals: 'approved', mode: 'insensitive' },
      email: { not: '' },
      role: { isNot: { name: { in: ['ADMIN', 'SYSTEM_ADMIN'] } } }
    },
    select: { id: true, email: true }
  })

  if (recipients.length) {
    await prisma.notification.createMany({
      data: recipients.map((recipient) => ({
        userId: recipient.id,
        senderId,
        eventId: event.id,
        title: `New crew event: ${event.title}`,
        body: event.description || `A new crew event starts ${event.startAt.toLocaleDateString('en-KE', { timeZone: 'Africa/Nairobi' })}.`,
        url: '/dashboard?tab=events'
      })),
      skipDuplicates: true
    })
  }

  const emailRecipients = recipients.filter((recipient) => !!recipient.email)
  const optedIn = emailRecipients.length
    ? await prisma.user.findMany({
        where: {
          id: { in: emailRecipients.map((recipient) => recipient.id) },
          eventEmailOptOut: false
        },
        select: { id: true, email: true }
      })
    : []
  await sendEventEmails(event, optedIn)
}

export async function GET() {
  try {
    const events = await prisma.event.findMany({ orderBy: { startAt: 'asc' } })
    return NextResponse.json(events)
  } catch (error) {
    console.error('events api error', error)
    return NextResponse.json({ error: 'Unable to load events.' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const access = await memberRole(request)
  if (access.denial) return NextResponse.json({ error: access.denial.message }, { status: access.denial.status })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid event request.' }, { status: 400 })
  }
  const parsed = createEventSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Enter a title and valid event dates.' }, { status: 400 })

  try {
    const event = await prisma.event.create({
      data: {
        title: parsed.data.title,
        description: parsed.data.description || null,
        tag: parsed.data.tag || null,
        startAt: parsed.data.startAt,
        endAt: parsed.data.endAt || parsed.data.startAt,
        createdBy: access.email || 'Unknown'
      }
    })

    after(async () => {
      try {
        await scheduleEventNotifications(event, access.userId)
      } catch (error) {
        console.error('event notifications could not be completed', { eventId: event.id, error })
      }
    })

    return NextResponse.json(event, { status: 201 })
  } catch (error) {
    console.error('event creation failed', error)
    return NextResponse.json({ error: 'Unable to create event.' }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  return updateEvent(request)
}

export async function PUT(request: Request) {
  return updateEvent(request)
}

async function updateEvent(request: Request) {
  const access = await memberRole(request)
  if (access.denial) return NextResponse.json({ error: access.denial.message }, { status: access.denial.status })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid event request.' }, { status: 400 })
  }
  const parsed = updateEventSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Invalid event details.' }, { status: 400 })

  const { id, ...fields } = parsed.data
  const data = Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== undefined)
  )
  if (Object.keys(data).length === 0) return NextResponse.json({ error: 'No event changes were provided.' }, { status: 400 })

  try {
    const event = await prisma.event.update({ where: { id }, data })
    return NextResponse.json(event)
  } catch (error) {
    console.error('event update failed', error)
    return NextResponse.json({ error: 'Unable to update event.' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const access = await memberRole(request)
  if (access.denial) return NextResponse.json({ error: access.denial.message }, { status: access.denial.status })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid event request.' }, { status: 400 })
  }
  const parsed = deleteEventSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Event id is required.' }, { status: 400 })

  try {
    await prisma.event.delete({ where: { id: parsed.data.id } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('event delete failed', error)
    return NextResponse.json({ error: 'Unable to delete event.' }, { status: 500 })
  }
}
