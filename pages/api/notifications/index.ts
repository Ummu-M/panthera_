import type { NextApiRequest, NextApiResponse } from 'next'
import { getServerSession } from 'next-auth/next'
import { z } from 'zod'
import { authOptions } from '@/app/lib/auth'
import { prisma } from '@/lib/prisma'
import { isSameOriginRequest } from '@/lib/security'
import { canSendNotifications } from '@/lib/permissions'

const updateSchema = z.object({
  id: z.string().uuid().optional(),
  markAllRead: z.boolean().optional()
}).strict().refine((value) => !!value.id || value.markAllRead === true)

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions)
  const sessionUser = (session as any)?.user
  const email = sessionUser?.email
  const sessionUserId = sessionUser?.id
  if (!sessionUserId && !email) return res.status(401).json({ error: 'Unauthorized' })

  try {
    const user = sessionUserId
      ? await prisma.user.findUnique({ where: { id: sessionUserId }, select: { id: true } })
      : await prisma.user.findFirst({
          where: { email: { equals: email, mode: 'insensitive' } },
          select: { id: true }
        })
    if (!user) return res.status(401).json({ error: 'Unauthorized' })

    if (req.method === 'GET') {
      if (req.query.view !== undefined && typeof req.query.view !== 'string') {
        return res.status(400).json({ error: 'Invalid notification view.' })
      }
      const view = typeof req.query.view === 'string' ? req.query.view : 'inbox'
      if (view !== 'inbox' && view !== 'sent') {
        return res.status(400).json({ error: 'Invalid notification view.' })
      }
      if (view === 'sent') {
        if (!canSendNotifications(sessionUser?.role)) return res.status(403).json({ error: 'Forbidden' })
        const sentNotifications = await prisma.notification.groupBy({
          by: ['title', 'body', 'url', 'createdAt'],
          where: { senderId: user.id },
          orderBy: { createdAt: 'desc' },
          take: 30,
          _count: { _all: true }
        })
        return res.status(200).json({
          sentNotifications: sentNotifications.map(({ _count, ...notification }) => ({
            ...notification,
            recipientCount: _count._all
          }))
        })
      }

      const [notifications, unreadCount] = await Promise.all([
        prisma.notification.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: 'desc' },
          take: 30,
          select: { id: true, eventId: true, title: true, body: true, url: true, readAt: true, createdAt: true }
        }),
        prisma.notification.count({ where: { userId: user.id, readAt: null } })
      ])
      return res.status(200).json({ notifications, unreadCount })
    }

    if (req.method === 'PATCH') {
      if (!isSameOriginRequest(req.headers.origin, req.headers.host)) return res.status(403).json({ error: 'Cross-origin request blocked' })
      const parsed = updateSchema.safeParse(req.body)
      if (!parsed.success) return res.status(400).json({ error: 'Invalid notification update.' })
      const where = parsed.data.id
        ? { id: parsed.data.id, userId: user.id }
        : { userId: user.id, readAt: null }
      await prisma.notification.updateMany({ where, data: { readAt: new Date() } })
      return res.status(200).json({ ok: true })
    }

    res.setHeader('Allow', ['GET', 'PATCH'])
    return res.status(405).json({ error: 'Method not allowed' })
  } catch (error) {
    console.error('notifications api error', error)
    return res.status(500).json({ error: 'Unable to process notifications.' })
  }
}
