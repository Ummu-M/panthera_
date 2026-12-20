import type { NextApiRequest, NextApiResponse } from 'next'
import { getServerSession } from 'next-auth/next'
import { z } from 'zod'
import { authOptions } from '@/app/lib/auth'
import { prisma } from '@/lib/prisma'
import { isSameOriginRequest } from '@/lib/security'

const preferenceSchema = z.object({ emailEventOptOut: z.boolean() }).strict()

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions)
  const email = (session as any)?.user?.email
  if (!email) return res.status(401).json({ error: 'Unauthorized' })

  if (req.method === 'GET') {
    try {
      const user = await prisma.user.findUnique({ where: { email }, select: { eventEmailOptOut: true } })
      if (!user) return res.status(404).json({ error: 'Member not found.' })
      return res.status(200).json({ emailEventOptOut: user.eventEmailOptOut })
    } catch (error) {
      console.error('notification preference lookup failed', error)
      return res.status(500).json({ error: 'Unable to load notification preferences.' })
    }
  }

  if (req.method === 'PATCH') {
    if (!isSameOriginRequest(req.headers.origin, req.headers.host)) return res.status(403).json({ error: 'Cross-origin request blocked' })
    const parsed = preferenceSchema.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ error: 'Invalid notification preference.' })
    try {
      const user = await prisma.user.update({
        where: { email },
        data: { eventEmailOptOut: parsed.data.emailEventOptOut },
        select: { eventEmailOptOut: true }
      })
      return res.status(200).json({ emailEventOptOut: user.eventEmailOptOut })
    } catch (error) {
      console.error('notification preference update failed', error)
      return res.status(500).json({ error: 'Unable to update notification preferences.' })
    }
  }

  res.setHeader('Allow', ['GET', 'PATCH'])
  return res.status(405).json({ error: 'Method not allowed' })
}
