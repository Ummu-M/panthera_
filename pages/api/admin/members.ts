import type { NextApiRequest, NextApiResponse } from 'next'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/app/lib/auth'
import { prisma } from '@/lib/prisma'
import { isSameOriginRequest } from '@/lib/security'
import { APP_ROLES, permissionError } from '@/lib/permissions'
import { createRegistrationIdentityKey } from '@/lib/registration-identity'
import { adminCreateMemberSchema, kuRegistrationNumberSchema, normalizeKenyanMobilePhone, usernameSchema } from '@/lib/member-intake'

function normalizeMember(user: any) {
  return {
    id: user.id,
    fullName: user.name || 'Unnamed member',
    email: user.email,
    username: user.username || '',
    phone: user.phone || '',
    registrationNumber: user.registrationNumber || '',
    school: user.school || 'Unassigned',
    course: user.course || '',
    yearOfStudy: user.yearOfStudy ?? null,
    joinDate: user.dateJoined || user.createdAt,
    status: (user.membershipStatus || 'pending').toLowerCase(),
    duesStatus: user.membershipFeeStatus.toLowerCase(),
    paidAt: user.paidAt,
    paidById: user.paidById,
    registrationFeeYear: user.registrationFeeYear,
    registrationFeeAmount: user.registrationFeeAmount,
    role: user.role?.label || user.role?.name || 'Member',
    roleName: user.role?.name || 'MEMBER'
  }
}

const memberUpdateSchema = z.object({
  phone: z.string().trim().min(9).max(24).transform(normalizeKenyanMobilePhone)
    .pipe(z.string().regex(/^\+2547\d{8}$/)).optional(),
  username: usernameSchema.optional(),
  registrationNumber: kuRegistrationNumberSchema.optional(),
  school: adminCreateMemberSchema.shape.school.optional(),
  course: z.string().trim().min(2).max(160).optional(),
  yearOfStudy: z.coerce.number().int().min(1).max(5).optional(),
  membershipStatus: z.enum(['pending', 'approved', 'rejected']).optional(),
  roleName: z.string().refine((value) => APP_ROLES.includes(value as (typeof APP_ROLES)[number]), 'Unknown role').optional()
}).strict().refine((data) => Object.keys(data).length > 0, 'No editable member fields were provided.')

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions as any)
  const role = (session as any)?.user?.role

  if (req.method !== 'GET' && req.method !== 'PATCH' && req.method !== 'DELETE') {
    res.setHeader('Allow', ['GET', 'PATCH', 'DELETE'])
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const actionPermission = req.method === 'GET'
    ? 'members.assignRole'
    : req.method === 'DELETE'
      ? 'members.remove'
      : 'members.update'
  const denial = permissionError(role, actionPermission)
  if (denial) return res.status(denial.status).json({ error: denial.message })

  try {
    if (req.method === 'PATCH') {
      if (!isSameOriginRequest(req.headers.origin, req.headers.host)) return res.status(403).json({ error: 'Cross-origin request blocked' })
      const { id, data } = req.body || {}
      if (typeof id !== 'string' || !data || typeof data !== 'object' || Array.isArray(data)) {
        return res.status(400).json({ error: 'Missing member id or data' })
      }
      const parsedUpdate = memberUpdateSchema.safeParse(data)
      if (!parsedUpdate.success) {
        return res.status(400).json({ error: parsedUpdate.error.issues[0]?.message || 'Invalid member details.' })
      }

      const targetMember = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          phone: true,
          registrationNumber: true,
          membershipStatus: true,
          role: { select: { name: true } }
        }
      })
      if (!targetMember) return res.status(404).json({ error: 'Member not found' })
      const isAdministrator = targetMember.role?.name === 'ADMIN' || targetMember.role?.name === 'SYSTEM_ADMIN'
      const update = parsedUpdate.data

      if (update.roleName) {
        const roleDenial = permissionError(role, 'members.assignRole')
        if (roleDenial) return res.status(roleDenial.status).json({ error: roleDenial.message })
        if (!isAdministrator && String(targetMember.membershipStatus || '').toLowerCase() !== 'approved') {
          return res.status(400).json({ error: 'Only approved members can be assigned a role' })
        }
      }
      if (update.membershipStatus) {
        const approvalDenial = permissionError(role, 'members.approve')
        if (approvalDenial) return res.status(approvalDenial.status).json({ error: approvalDenial.message })
      }

      const allowedFields = ['phone', 'username', 'registrationNumber', 'school', 'course', 'yearOfStudy', 'membershipStatus']
      const updateData: Record<string, unknown> = {}
      for (const key of allowedFields as Array<keyof typeof update>) {
        if (Object.prototype.hasOwnProperty.call(update, key)) updateData[key] = update[key]
      }

      if (update.roleName) {
        const requestedRole = await prisma.role.findUnique({ where: { name: update.roleName } })
        if (!requestedRole) return res.status(400).json({ error: 'Role is not configured' })
        updateData.roleId = requestedRole.id
        if (isAdministrator && update.roleName !== 'SYSTEM_ADMIN' && !targetMember.membershipStatus) {
          updateData.membershipStatus = 'approved'
        }
      }

      const nextRegistrationNumber = typeof updateData.registrationNumber === 'string'
        ? updateData.registrationNumber
        : targetMember.registrationNumber
      const nextPhone = typeof updateData.phone === 'string'
        ? updateData.phone
        : targetMember.phone
      if (update.registrationNumber || update.phone) {
        updateData.registrationIdentityKey = createRegistrationIdentityKey({
          name: targetMember.name,
          phone: nextPhone,
          registrationNumber: nextRegistrationNumber
        })
      }

      const membershipStatusUpdate = typeof updateData.membershipStatus === 'string'
        ? updateData.membershipStatus.toLowerCase()
        : null
      const newlyApproved = membershipStatusUpdate === 'approved'
        && String(targetMember.membershipStatus || '').toLowerCase() !== 'approved'

      const user = await prisma.$transaction(async (transaction) => {
        const updated = await transaction.user.update({
          where: { id },
          data: updateData,
          include: { role: true }
        })

        if (newlyApproved) {
          await transaction.notification.create({
            data: {
              userId: updated.id,
              title: 'Membership approved',
              body: "Your membership is approved. Sign in with the password you chose during registration. If you don't have one, sign in with Google and set one in Profile, or contact a Scout Leader for a temporary password.",
              url: '/dashboard'
            }
          })
        }

        return updated
      })
      return res.status(200).json({ member: normalizeMember(user) })
    }

    if (req.method === 'DELETE') {
      if (!isSameOriginRequest(req.headers.origin, req.headers.host)) return res.status(403).json({ error: 'Cross-origin request blocked' })
      const { id } = req.body || {}
      if (typeof id !== 'string' || !id) return res.status(400).json({ error: 'Member id is required' })
      const targetMember = await prisma.user.findUnique({ where: { id }, select: { id: true } })
      if (!targetMember) return res.status(404).json({ error: 'Member not found' })
      await prisma.user.delete({ where: { id } })
      return res.status(200).json({ ok: true })
    }

    const users = await prisma.user.findMany({
      include: { role: true },
      orderBy: { createdAt: 'desc' }
    })
    return res.status(200).json({ members: users.map(normalizeMember) })
  } catch (error) {
    if (error instanceof Error && error.message === 'DUPLICATE_MEMBER') {
      return res.status(409).json({ error: 'A member already exists with this phone, email, or registration number.' })
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return res.status(409).json({ error: 'That username, phone, email, or registration number is already in use.' })
    }
    console.error('members api error', error)
    return res.status(500).json({ error: 'Unable to process members request' })
  }
}
