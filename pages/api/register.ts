import { timingSafeEqual } from 'node:crypto'
import type { NextApiRequest, NextApiResponse } from 'next'
import bcrypt from 'bcrypt'
import { Prisma } from '@prisma/client'
import { getServerSession } from 'next-auth/next'
import { z } from 'zod'
import { authOptions } from '@/app/lib/auth'
import { prisma } from '@/lib/prisma'
import { isSameOriginRequest } from '@/lib/security'
import {
  isAllowedGoogleRegistrationEmail,
  kuRegistrationNumberSchema,
  memberPasswordSchema,
  normalizeKenyanMobilePhone,
  usernameSchema
} from '@/lib/member-intake'
import { createRegistrationIdentityKey } from '@/lib/registration-identity'

const onboardingSchema = z.object({
  username: usernameSchema,
  password: memberPasswordSchema,
  registrationNumber: kuRegistrationNumberSchema,
  phone: z.string().trim().min(9).max(24).transform(normalizeKenyanMobilePhone)
    .pipe(z.string().regex(/^\+2547\d{8}$/)),
  yearOfStudy: z.coerce.number().int().min(1).max(5),
  crewPasscode: z.string().trim().max(128).optional().default('')
}).strict()

function isMatchingPasscode(received: string, expected: string) {
  const receivedBytes = Buffer.from(received)
  const expectedBytes = Buffer.from(expected)
  return receivedBytes.length === expectedBytes.length && timingSafeEqual(receivedBytes, expectedBytes)
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  if (!isSameOriginRequest(req.headers.origin, req.headers.host)) {
    return res.status(403).json({ error: 'Cross-origin request blocked' })
  }

  const parsed = onboardingSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Enter valid onboarding details.' })
  }

  try {
    const session = await getServerSession(req, res, authOptions)
    const userId = (session as { user?: { id?: string; email?: string | null } } | null)?.user?.id
    if (!userId) return res.status(401).json({ error: 'Sign in with your Google account to complete registration.' })

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { role: true }
    })
    if (!user || !session?.user?.email || user.email.toLowerCase() !== session.user.email.toLowerCase()) {
      return res.status(401).json({ error: 'Your signed-in account could not be verified.' })
    }
    if (!isAllowedGoogleRegistrationEmail(user.email, process.env.ADMIN_EMAIL)) {
      return res.status(403).json({ error: 'Use your verified KU student Google account to register.' })
    }
    if (user.role?.name === 'ADMIN' || user.role?.name === 'SYSTEM_ADMIN') {
      return res.status(403).json({ error: 'Administrator accounts do not use student onboarding.' })
    }

    const googleAccount = await prisma.account.findFirst({
      where: { userId: user.id, provider: 'google' },
      select: { id: true }
    })
    if (!googleAccount) return res.status(403).json({ error: 'Complete Google sign-in before submitting student details.' })

    const configuredPasscode = process.env.CREW_INVITE_CODE?.trim()
    if (parsed.data.crewPasscode) {
      if (!configuredPasscode) return res.status(503).json({ error: 'Crew passcode entry is not enabled. Leave it blank to request leader approval.' })
      if (!isMatchingPasscode(parsed.data.crewPasscode, configuredPasscode)) {
        return res.status(403).json({ error: 'That crew passcode is not valid.' })
      }
    }

    if (user.registrationNumber) {
      return res.status(200).json({ status: user.membershipStatus || 'pending', alreadyCompleted: true })
    }

    const registrationNumber = parsed.data.registrationNumber
    const username = parsed.data.username
    const registrationIdentityKey = createRegistrationIdentityKey({
      name: user.name,
      phone: parsed.data.phone,
      registrationNumber
    })
    const [registrationOwner, usernameOwner, phoneCandidates, credentialOwner] = await Promise.all([
      prisma.user.findFirst({
        where: {
          id: { not: user.id },
          registrationNumber: { equals: registrationNumber, mode: 'insensitive' }
        },
        select: { id: true }
      }),
      prisma.user.findUnique({
        where: { username },
        select: { id: true }
      }),
      prisma.user.findMany({
        where: { id: { not: user.id }, phone: { not: null } },
        select: { id: true, phone: true }
      }),
      prisma.memberCredential.findUnique({
        where: { phone: parsed.data.phone },
        select: { userId: true }
      })
    ])
    if (registrationOwner) return res.status(409).json({ error: 'That KU registration number is already in use.' })
    if (usernameOwner) return res.status(409).json({ error: 'That username is already in use.' })
    if (phoneCandidates.some((candidate) => normalizeKenyanMobilePhone(candidate.phone || '') === parsed.data.phone)
      || (credentialOwner && credentialOwner.userId !== user.id)) {
      return res.status(409).json({ error: 'That phone number is already linked to another member.' })
    }

    const memberRole = await prisma.role.upsert({
      where: { name: 'MEMBER' },
      update: { label: 'Member' },
      create: { name: 'MEMBER', label: 'Member' }
    })
    const membershipStatus = parsed.data.crewPasscode && configuredPasscode ? 'approved' : 'pending'
    const passwordHash = await bcrypt.hash(parsed.data.password, 12)
    const updatedUser = await prisma.$transaction(async (transaction) => {
      const updated = await transaction.user.update({
        where: { id: user.id },
        data: {
          registrationNumber,
          registrationIdentityKey,
          username,
          phone: parsed.data.phone,
          yearOfStudy: parsed.data.yearOfStudy,
          roleId: memberRole.id,
          membershipStatus
        },
        select: { membershipStatus: true }
      })
      await transaction.memberCredential.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          phone: parsed.data.phone,
          passwordHash
        },
        update: {
          phone: parsed.data.phone,
          passwordHash,
          mustChangePassword: false,
          failedAttempts: 0,
          lockedUntil: null
        }
      })
      return updated
    })

    return res.status(200).json({
      status: updatedUser.membershipStatus,
      message: updatedUser.membershipStatus === 'approved'
        ? 'Registration complete. Your crew passcode approved your account.'
        : 'Registration complete. Your account is waiting for leader approval.'
    })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return res.status(409).json({ error: 'That username, registration number, or phone number is already in use.' })
    }
    console.error('member onboarding failed', error)
    return res.status(500).json({ error: 'Unable to complete onboarding right now.' })
  }
}
