import type { NextApiRequest, NextApiResponse } from 'next'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/app/lib/auth'
import { prisma } from '@/lib/prisma'
import { permissionError } from '@/lib/permissions'
import { isSameOriginRequest } from '@/lib/security'

class FeeStatusConflictError extends Error {}
class MemberNotFoundError extends Error {}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'PATCH') {
    res.setHeader('Allow', 'PATCH')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const session = await getServerSession(req, res, authOptions as any)
  const email = (session as any)?.user?.email
  const role = (session as any)?.user?.role
  if (!email) return res.status(401).json({ error: 'Unauthorized' })

  const requestedStatus = req.body?.status
  const permission = requestedStatus === 'UNPAID' ? 'members.fee.markUnpaid' : 'members.fee.markPaid'
  const denial = permissionError(role, permission)
  if (denial) return res.status(denial.status).json({ error: denial.message })
  if (!isSameOriginRequest(req.headers.origin, req.headers.host)) return res.status(403).json({ error: 'Cross-origin request blocked' })

  const memberId = typeof req.body?.memberId === 'string' ? req.body.memberId : ''
  if (!memberId || (requestedStatus !== 'PAID' && requestedStatus !== 'UNPAID')) {
    return res.status(400).json({ error: 'Member id and a valid fee status are required' })
  }

  try {
    const actor = await prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: { id: true, email: true }
    })
    if (!actor) return res.status(401).json({ error: 'Member account not found' })

    const member = await prisma.$transaction(async (transaction) => {
      const current = await transaction.user.findFirst({
        where: {
          id: memberId,
          membershipStatus: { equals: 'approved', mode: 'insensitive' },
          role: { isNot: { name: { in: ['ADMIN', 'SYSTEM_ADMIN'] } } }
        },
        select: {
          id: true,
          email: true,
          membershipFeeStatus: true
        }
      })
      if (!current) throw new MemberNotFoundError()

      if (current.membershipFeeStatus === requestedStatus) return current

      const paidAt = requestedStatus === 'PAID' ? new Date() : null
      const result = await transaction.user.updateMany({
        where: { id: memberId, membershipFeeStatus: current.membershipFeeStatus },
        data: {
          membershipFeeStatus: requestedStatus,
          paidAt,
          paidById: requestedStatus === 'PAID' ? actor.id : null,
          registrationFeePaid: requestedStatus === 'PAID',
          registrationFeeAmount: 100,
          registrationFeePaidAt: paidAt,
          registrationFeeYear: requestedStatus === 'PAID' ? new Date().getFullYear() : null
        }
      })
      if (result.count !== 1) throw new FeeStatusConflictError()

      await transaction.paymentLog.create({
        data: {
          memberId: current.id,
          memberEmail: current.email,
          actorId: actor.id,
          actorEmail: actor.email,
          previousStatus: current.membershipFeeStatus,
          newStatus: requestedStatus,
          amount: 100
        }
      })

      return transaction.user.findUniqueOrThrow({
        where: { id: memberId },
        select: {
          id: true,
          membershipFeeStatus: true,
          paidAt: true,
          paidById: true,
          feeMarkedBy: { select: { name: true, email: true } }
        }
      })
    })

    return res.status(200).json({ member })
  } catch (error) {
    if (error instanceof MemberNotFoundError) return res.status(404).json({ error: 'Approved member not found' })
    if (error instanceof FeeStatusConflictError) return res.status(409).json({ error: 'Membership fee status changed concurrently; reload and try again' })
    console.error('membership fee update failed', error)
    return res.status(500).json({ error: 'Unable to update membership fee status' })
  }
}
