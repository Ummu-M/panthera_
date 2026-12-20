import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/app/lib/auth'
import { prisma } from '@/lib/prisma'
import { hasPermission } from '@/lib/permissions'
import { isAllowedGoogleRegistrationEmail } from '@/lib/member-intake'
import OnboardingForm from './OnboardingForm'

export const dynamic = 'force-dynamic'

export default async function OnboardingPage() {
  const session = await getServerSession(authOptions)
  const sessionUser = (session as any)?.user
  if (!sessionUser?.id || !sessionUser.email) redirect('/register')

  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    include: { role: true }
  })
  if (!user || !isAllowedGoogleRegistrationEmail(user.email, process.env.ADMIN_EMAIL)) redirect('/register')
  if (hasPermission(user.role?.name, 'members.assignRole')) redirect('/admin')
  if (user.registrationNumber) {
    if (String(user.membershipStatus || '').toLowerCase() === 'rejected') redirect('/access-denied')
    redirect(String(user.membershipStatus || '').toLowerCase() === 'approved' ? '/dashboard' : '/pending-approval')
  }

  const googleAccount = await prisma.account.findFirst({
    where: { userId: user.id, provider: 'google' },
    select: { id: true }
  })
  if (!googleAccount) redirect('/register')

  return <OnboardingForm fullName={user.name || sessionUser.name || 'Google account'} email={user.email} />
}
