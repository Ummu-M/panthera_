import type { NextApiRequest, NextApiResponse } from 'next'
import bcrypt from 'bcrypt'
import { getServerSession } from 'next-auth/next'
import { z } from 'zod'
import { authOptions } from '@/app/lib/auth'
import { prisma } from '@/lib/prisma'
import { isSameOriginRequest } from '@/lib/security'
import { permissionError } from '@/lib/permissions'
import { memberPasswordSchema } from '@/lib/member-intake'

const requestSchema = z.object({
  memberId: z.string().uuid(),
  temporaryPassword: memberPasswordSchema
}).strict()

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  if (!isSameOriginRequest(req.headers.origin, req.headers.host)) {
    return res.status(403).json({ error: 'Cross-origin request blocked' })
  }

  const session = await getServerSession(req, res, authOptions)
  const role = (session as any)?.user?.role
  const denial = permissionError(role, 'members.assignRole')
  if (denial) return res.status(denial.status).json({ error: denial.message })

  const parsed = requestSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Choose a temporary password with at least 12 characters, including uppercase, lowercase, and a number.' })
  }

  try {
    const member = await prisma.user.findUnique({
      where: { id: parsed.data.memberId },
      select: { id: true, registrationNumber: true }
    })
    if (!member) return res.status(404).json({ error: 'Member not found.' })

    if (parsed.data.temporaryPassword.normalize('NFKC').toUpperCase() === member.registrationNumber?.normalize('NFKC').toUpperCase()) {
      return res.status(400).json({ error: 'Choose a password different from the member registration number.' })
    }

    const passwordHash = await bcrypt.hash(parsed.data.temporaryPassword, 12)
    await prisma.memberCredential.upsert({
      where: { userId: member.id },
      create: {
        userId: member.id,
        passwordHash,
        mustChangePassword: true
      },
      update: {
        passwordHash,
        mustChangePassword: true,
        failedAttempts: 0,
        lockedUntil: null
      }
    })

    return res.status(200).json({ ok: true })
  } catch (error) {
    console.error('admin member password reset failed', error)
    return res.status(500).json({ error: 'Unable to reset the member password right now.' })
  }
}
