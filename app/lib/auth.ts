import NextAuth, { type NextAuthOptions } from 'next-auth'
import { randomBytes } from 'node:crypto'
import bcrypt from 'bcrypt'
import CredentialsProvider from 'next-auth/providers/credentials'
import GoogleProvider from 'next-auth/providers/google'
import { PrismaAdapter } from '@next-auth/prisma-adapter'
import { prisma } from '@/lib/prisma'
import { isAllowedGoogleRegistrationEmail } from '@/lib/member-intake'

const MAX_MEMBER_LOGIN_ATTEMPTS = 5
const MEMBER_LOGIN_LOCK_MS = 15 * 60 * 1000
let dummyPasswordHash: Promise<string> | undefined

function compareUnknownMemberPassword(password: string) {
  dummyPasswordHash ||= bcrypt.hash(randomBytes(32).toString('hex'), 12)
  return dummyPasswordHash.then((hash) => bcrypt.compare(password, hash))
}

async function resolveUserRole(email?: string | null) {
  if (!email) return 'PENDING'

  try {
    const normalizedEmail = email.trim().toLowerCase()
    const configuredAdmin = process.env.ADMIN_EMAIL?.trim().toLowerCase()
    if (configuredAdmin && normalizedEmail === configuredAdmin) {
      const adminRole = await prisma.role.upsert({
        where: { name: 'SYSTEM_ADMIN' },
        update: { label: 'System Administrator' },
        create: { name: 'SYSTEM_ADMIN', label: 'System Administrator' }
      })
      const existing = await prisma.user.findFirst({
        where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
        include: { role: true }
      })
      if (!existing) {
        await prisma.user.create({
          data: {
            email,
            name: 'System Admin',
            membershipStatus: 'approved',
            role: { connect: { id: adminRole.id } }
          }
        })
      } else if (existing.role?.name !== 'ADMIN' && existing.role?.name !== 'SYSTEM_ADMIN'
        || String(existing.membershipStatus || '').toLowerCase() !== 'approved') {
        await prisma.user.update({
          where: { id: existing.id },
          data: { roleId: adminRole.id, membershipStatus: 'approved' }
        })
      }
    }

    const dbUser = await prisma.user.findFirst({
      where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
      include: { role: true }
    })
    if (!dbUser) return 'PENDING'

    const status = String(dbUser.membershipStatus || '').toLowerCase()
    if (status === 'pending' || status === 'rejected') return 'PENDING'
    if (status === 'approved') return dbUser.role?.name || 'MEMBER'
    if (dbUser.role?.name && dbUser.role.name !== 'MEMBER') return dbUser.role.name
  } catch (error) {
    console.error('resolveUserRole error', error)
  }

  return 'PENDING'
}

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  logger: {
    error(code, metadata: any) {
      console.error('>>> NEXTAUTH ERROR:', code)
      console.error('>>> DETAILS:', metadata?.message || metadata)
    }
  },
  providers: [
    CredentialsProvider({
      id: 'member-credentials',
      name: 'Member username or email and password',
      credentials: {
        usernameOrEmail: { label: 'Username or Email', type: 'text' },
        password: { label: 'Password', type: 'password' }
      },
      async authorize(credentials) {
        const identifier = typeof credentials?.usernameOrEmail === 'string'
          ? credentials.usernameOrEmail.trim().toLowerCase()
          : ''
        const password = credentials?.password
        if (!identifier || typeof password !== 'string' || !password || password.length > 128) return null

        try {
          const member = await prisma.user.findFirst({
            where: {
              OR: [
                { email: { equals: identifier, mode: 'insensitive' } },
                { username: identifier }
              ]
            },
            include: { role: true, memberCredential: true, accounts: { select: { provider: true } } }
          })
          const credential = member?.memberCredential
          const hasGoogleAccount = member?.accounts.some((account) => account.provider === 'google')
          if (!credential || !hasGoogleAccount
            || !isAllowedGoogleRegistrationEmail(member?.email || '', process.env.ADMIN_EMAIL)) {
            await compareUnknownMemberPassword(password)
            return null
          }
          const now = new Date()
          if (credential.lockedUntil && credential.lockedUntil > now) return null
          if (credential.lockedUntil) {
            await prisma.memberCredential.updateMany({
              where: { id: credential.id, lockedUntil: { lte: now } },
              data: { failedAttempts: 0, lockedUntil: null }
            })
          }

          const passwordMatches = await bcrypt.compare(password, credential.passwordHash)
          if (!passwordMatches) {
            const failed = await prisma.memberCredential.update({
              where: { id: credential.id },
              data: { failedAttempts: { increment: 1 } },
              select: { failedAttempts: true }
            })
            if (failed.failedAttempts >= MAX_MEMBER_LOGIN_ATTEMPTS) {
              await prisma.memberCredential.update({
                where: { id: credential.id },
                data: { lockedUntil: new Date(now.getTime() + MEMBER_LOGIN_LOCK_MS) }
              })
            }
            return null
          }

          if (String(member.membershipStatus || '').toLowerCase() === 'rejected') return null

          await prisma.memberCredential.update({
            where: { id: credential.id },
            data: { failedAttempts: 0, lockedUntil: null }
          })
          return {
            id: member.id,
            email: member.email,
            name: member.name,
            image: member.image,
            username: member.username,
            role: member.role?.name || 'MEMBER',
            status: String(member.membershipStatus || 'pending').toLowerCase(),
            mustChangePassword: credential.mustChangePassword
          }
        } catch (error) {
          console.error('member credential authorization failed', error)
          return null
        }
      }
    }),
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [GoogleProvider({
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          allowDangerousEmailAccountLinking: true,
          profile(profile) {
            const email = profile.email?.trim().toLowerCase()
            if (profile.email_verified !== true || !email
              || !isAllowedGoogleRegistrationEmail(email, process.env.ADMIN_EMAIL)) {
              throw new Error('Use your verified @students.ku.ac.ke Google account to register.')
            }
            if (!profile.name?.trim()) {
              throw new Error('Your Google profile must include your full name.')
            }
            return {
              id: profile.sub,
              name: profile.name.trim(),
              email,
              image: profile.picture
            }
          }
        })]
      : [])
  ],
  adapter: PrismaAdapter(prisma as any),
  session: { strategy: 'jwt' },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== 'google') return true

      const googleProfile = profile as {
        email?: string
        email_verified?: boolean
        name?: string
        picture?: string
      } | undefined
      const email = googleProfile?.email?.trim().toLowerCase()
      if (!email || googleProfile?.email_verified !== true
        || !isAllowedGoogleRegistrationEmail(email, process.env.ADMIN_EMAIL)
        || !googleProfile.name?.trim()) {
        return false
      }

      const existing = await prisma.user.findFirst({
        where: { email: { equals: email, mode: 'insensitive' } },
        select: { id: true }
      })
      if (existing) {
        await prisma.user.update({
          where: { id: existing.id },
          data: { name: googleProfile.name.trim(), image: googleProfile.picture || null }
        })
      }
      return true
    },
    async jwt({ token, user }) {
      const email = user?.email || token.email || (token as any)?.sub
      if (email) {
        let dbUser = await prisma.user.findFirst({
          where: { email: { equals: email, mode: 'insensitive' } },
          include: { role: true, memberCredential: true }
        })
        const isConfiguredAdmin = email.trim().toLowerCase() === process.env.ADMIN_EMAIL?.trim().toLowerCase()
        if (dbUser && !isConfiguredAdmin && !dbUser.roleId) {
          const memberRole = await prisma.role.upsert({
            where: { name: 'MEMBER' },
            update: { label: 'Member' },
            create: { name: 'MEMBER', label: 'Member' }
          })
          dbUser = await prisma.user.update({
            where: { id: dbUser.id },
            data: {
              roleId: memberRole.id,
              membershipStatus: dbUser.membershipStatus || 'pending'
            },
            include: { role: true, memberCredential: true }
          })
        }
        if (dbUser) token.sub = dbUser.id
        token.role = await resolveUserRole(email)
        token.username = dbUser?.username || null
        token.status = dbUser?.membershipStatus || (isConfiguredAdmin ? 'approved' : 'not_started')
        token.membershipStatus = token.status
        token.needsRegistration = !isConfiguredAdmin
          && (!dbUser || (dbUser.role?.name === 'MEMBER' && !dbUser.registrationNumber))
        token.mustChangePassword = dbUser?.memberCredential?.mustChangePassword || false
      }
      return token
    },
    async session({ session, token }) {
      const role = (token as any)?.role || 'PENDING'
      const membershipStatus = (token as any)?.membershipStatus || 'not_started'
      const needsRegistration = !!(token as any)?.needsRegistration
      ;(session as any).user = (session as any).user || {}
      ;(session as any).user.id = token.sub
      ;(session as any).user.role = role
      ;(session as any).user.status = (token as any)?.status || membershipStatus
      ;(session as any).user.membershipStatus = membershipStatus
      ;(session as any).user.username = (token as any)?.username || null
      ;(session as any).user.needsRegistration = needsRegistration
      ;(session as any).user.mustChangePassword = !!(token as any)?.mustChangePassword
      return session
    }
  }
}

export default NextAuth(authOptions)
