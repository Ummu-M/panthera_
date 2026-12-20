import type { NextApiRequest, NextApiResponse } from 'next'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/app/lib/auth'
import { assertPushConfiguration, normalizeNotificationUrl, PushConfigurationError, sendPushBroadcast } from '@/lib/push-notifications'
import { isSameOriginRequest } from '@/lib/security'
import { canSendNotifications } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'

const SEND_COOLDOWN_MS = 60_000

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions as any)
  const sessionUser = (session as any)?.user
  const role = sessionUser?.role
  if (!sessionUser?.email || !sessionUser?.id) return res.status(401).json({ error: 'Unauthorized' })
  if (!canSendNotifications(role)) return res.status(403).json({ error: 'Forbidden' })

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  if (!isSameOriginRequest(req.headers.origin, req.headers.host)) return res.status(403).json({ error: 'Cross-origin request blocked.' })

  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : ''
  const body = typeof req.body?.body === 'string' ? req.body.body.trim() : ''
  if (!title || title.length > 80) return res.status(400).json({ error: 'Title is required and must be 80 characters or fewer.' })
  if (!body || body.length > 240) return res.status(400).json({ error: 'Message is required and must be 240 characters or fewer.' })

  try {
    assertPushConfiguration()
    const user = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: { id: true }
    })
    if (!user) return res.status(401).json({ error: 'Unauthorized' })

    const subscriptions = await prisma.pushSubscription.findMany()
    const now = new Date()
    const availableAfter = new Date(now.getTime() - SEND_COOLDOWN_MS)
    const claimedSlot = await prisma.user.updateMany({
      where: {
        id: user.id,
        OR: [
          { notificationLastSentAt: null },
          { notificationLastSentAt: { lte: availableAfter } }
        ]
      },
      data: { notificationLastSentAt: now }
    })
    if (claimedSlot.count !== 1) {
      const latest = await prisma.user.findUnique({
        where: { id: user.id },
        select: { notificationLastSentAt: true }
      })
      const retryAfter = latest?.notificationLastSentAt
        ? Math.max(1, Math.ceil((latest.notificationLastSentAt.getTime() + SEND_COOLDOWN_MS - now.getTime()) / 1000))
        : 60
      res.setHeader('Retry-After', String(retryAfter))
      return res.status(429).json({ error: 'Please wait before sending another notification.' })
    }

    const recipientIds = Array.from(new Set(subscriptions.map((subscription) => subscription.userId)))
    if (recipientIds.length) {
      await prisma.notification.createMany({
        data: recipientIds.map((userId) => ({
          userId,
          senderId: user.id,
          eventId: null,
          title,
          body,
          url: normalizeNotificationUrl(req.body?.url)
        }))
      })
    }

    const result = await sendPushBroadcast(
      { title, body, url: normalizeNotificationUrl(req.body?.url) },
      subscriptions
    )
    return res.status(200).json(result)
  } catch (error) {
    console.error('notification broadcast error', error)
    const status = error instanceof PushConfigurationError ? 503 : 500
    return res.status(status).json({ error: 'Unable to send notifications.' })
  }
}