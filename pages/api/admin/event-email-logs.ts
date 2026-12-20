import type { NextApiRequest, NextApiResponse } from 'next'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/app/lib/auth'
import { prisma } from '@/lib/prisma'
import { permissionError } from '@/lib/permissions'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const session = await getServerSession(req, res, authOptions)
  const role = (session as any)?.user?.role
  const denial = permissionError(role, 'events.manage')
  if (denial) return res.status(denial.status).json({ error: denial.message })

  try {
    const failures = await prisma.eventEmailLog.findMany({
      where: { status: 'FAILED' },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        email: true,
        error: true,
        createdAt: true,
        event: { select: { title: true } }
      }
    })
    return res.status(200).json({ failures })
  } catch (error) {
    console.error('event email log lookup failed', error)
    return res.status(500).json({ error: 'Unable to load event email failures.' })
  }
}
