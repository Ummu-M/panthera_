import type { NextApiRequest, NextApiResponse } from 'next'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/app/lib/auth'
import { prisma } from '@/lib/prisma'
import { CREW_DIRECTORY_ROLES, hasPermission, permissionError } from '@/lib/permissions'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const session = await getServerSession(req, res, authOptions as any)
  const role = (session as any)?.user?.role
  const denial = permissionError(role, 'members.read')
  if (denial) return res.status(denial.status).json({ error: denial.message })

  const memberId = typeof req.query.memberId === 'string' ? req.query.memberId : ''
  if (!memberId) return res.status(400).json({ error: 'Member id is required' })

  try {
    const member = await prisma.user.findFirst({
      where: {
        id: memberId,
        OR: [
          { membershipStatus: { in: ['approved', 'pending'], mode: 'insensitive' } },
          { role: { is: { name: { in: [...CREW_DIRECTORY_ROLES, 'ADMIN'] } } } }
        ]
      },
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        phone: true,
        registrationNumber: true,
        school: true,
        course: true,
        yearOfStudy: true,
        membershipStatus: true,
        membershipFeeStatus: true,
        paidAt: true,
        paidById: true,
        feeMarkedBy: { select: { name: true, email: true } },
        dateJoined: true,
        createdAt: true,
        role: { select: { name: true, label: true } }
      }
    })

    if (!member) return res.status(404).json({ error: 'Member not found' })

    const badges = hasPermission(role, 'badges.readAll')
      ? await prisma.badgeCompletion.findMany({
          where: { userId: member.id },
          select: { id: true, badgeName: true, category: true, reportName: true, reportUrl: true, status: true, progressStatus: true, updatedAt: true },
          orderBy: { completedAt: 'desc' }
        })
      : []

    return res.status(200).json({ member, badges })
  } catch (error) {
    console.error('leadership members api error', error)
    return res.status(500).json({ error: 'Unable to load member details and badge progress' })
  }
}
