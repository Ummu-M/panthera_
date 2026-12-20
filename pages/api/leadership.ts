import type { NextApiRequest, NextApiResponse } from 'next'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/app/lib/auth'
import {
  ASSIGNED_ROLE_BY_LEADERSHIP_KEY,
  DEFAULT_LEADERSHIP,
  resolveLeadershipRoster
} from '@/lib/leadership'
import { prisma } from '@/lib/prisma'
import { isSameOriginRequest } from '@/lib/security'
import { permissionError } from '@/lib/permissions'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') {
      const denial = permissionError(null, 'leadership.readPublic')
      if (denial) return res.status(denial.status).json({ error: denial.message })
      res.setHeader('Cache-Control', 'no-store, max-age=0')
      const [stored, assigned] = await Promise.all([
        prisma.crewLeadership.findMany(),
        prisma.user.findMany({
          where: {
            membershipStatus: { equals: 'approved', mode: 'insensitive' },
            role: {
              is: {
                name: {
                  in: [...new Set(Object.values(ASSIGNED_ROLE_BY_LEADERSHIP_KEY))]
                }
              }
            }
          },
          select: { name: true, role: { select: { name: true } } }
        })
      ])
      return res.status(200).json(resolveLeadershipRoster(stored, assigned))
    }

    if (req.method !== 'PATCH') {
      res.setHeader('Allow', ['GET', 'PATCH'])
      return res.status(405).json({ error: 'Method not allowed' })
    }

    const session = await getServerSession(req, res, authOptions)
    const role = (session as any)?.user?.role
    const denial = permissionError(role, 'leadership.manage')
    if (denial) return res.status(denial.status).json({ error: denial.message })
    if (!isSameOriginRequest(req.headers.origin, req.headers.host)) return res.status(403).json({ error: 'Cross-origin request blocked' })

    const { roleKey, name } = req.body || {}
    const leader = DEFAULT_LEADERSHIP.find((item) => item.roleKey === roleKey)
    const normalizedName = typeof name === 'string' ? name.trim() : ''
    if (!leader) return res.status(400).json({ error: 'Unknown leadership role' })
    if (!normalizedName || normalizedName.length > 100) return res.status(400).json({ error: 'Name must be between 1 and 100 characters' })

    const updated = await prisma.crewLeadership.upsert({
      where: { roleKey },
      create: { roleKey, name: normalizedName },
      update: { name: normalizedName }
    })

    return res.status(200).json({ ...leader, name: updated.name })
  } catch (err) {
    console.error('leadership api error', err)
    return res.status(500).json({ error: 'Unable to load or update the crew roster' })
  }
}