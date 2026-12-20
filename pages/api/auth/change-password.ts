import type { NextApiRequest, NextApiResponse } from 'next'
import bcrypt from 'bcrypt'
import { Prisma } from '@prisma/client'
import { getServerSession } from 'next-auth/next'
import { z } from 'zod'
import { authOptions } from '@/app/lib/auth'
import { prisma } from '@/lib/prisma'
import { isSameOriginRequest } from '@/lib/security'
import { memberPasswordSchema, usernameSchema } from '@/lib/member-intake'

const requestSchema = z.object({
  username: usernameSchema.optional(),
  password: memberPasswordSchema.optional()
}).strict().refine((data) => data.username !== undefined || data.password !== undefined, 'Enter a username or password to update.')

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  if (!isSameOriginRequest(req.headers.origin, req.headers.host)) {
    return res.status(403).json({ error: 'Cross-origin request blocked' })
  }

  const session = await getServerSession(req, res, authOptions)
  const userId = (session as { user?: { id?: string } } | null)?.user?.id
  if (!userId) return res.status(401).json({ error: 'Unauthorized' })

  const parsed = requestSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Enter a valid username and password.'
    })
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true, registrationNumber: true }
    })
    if (!user) return res.status(404).json({ error: 'Account not found.' })

    if (parsed.data.password
      && parsed.data.password.normalize('NFKC').toUpperCase() === user.registrationNumber?.normalize('NFKC').toUpperCase()) {
      return res.status(400).json({ error: 'Choose a password different from your registration number.' })
    }

    const passwordHash = parsed.data.password
      ? await bcrypt.hash(parsed.data.password, 12)
      : null
    await prisma.$transaction(async (transaction) => {
      if (parsed.data.username !== undefined) {
        await transaction.user.update({
          where: { id: user.id },
          data: { username: parsed.data.username }
        })
      }
      if (passwordHash) {
        await transaction.memberCredential.upsert({
          where: { userId: user.id },
          create: {
            userId: user.id,
            passwordHash
          },
          update: {
            passwordHash,
            mustChangePassword: false,
            failedAttempts: 0,
            lockedUntil: null
          }
        })
      }
    })
    return res.status(200).json({ ok: true })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return res.status(409).json({ error: 'That username is already in use.' })
    }
    console.error('member password update failed', error)
    return res.status(500).json({ error: 'Unable to update your password right now.' })
  }
}
