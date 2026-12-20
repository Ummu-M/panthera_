import { getServerSession } from 'next-auth/next'
import { authOptions } from '../../lib/auth'
import { prisma } from '@/lib/prisma'
import { theme } from '@/lib/theme'
import CrewMemberDirectory from './CrewMemberDirectory'
import { CREW_DIRECTORY_ROLES, hasPermission } from '@/lib/permissions'

const C = theme

export default async function MembersDirectoryPage() {
  const session = await getServerSession(authOptions as any)
  const role = (session as any)?.user?.role

  if (!hasPermission(role, 'members.read')) {
    return (
      <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: C.forest950, color: C.text, padding: 24 }}>
        Access denied
      </main>
    )
  }

  const members = await prisma.user.findMany({
    where: {
      OR: [
        { membershipStatus: { in: ['approved', 'pending'], mode: 'insensitive' } },
        { role: { is: { name: { in: [...CREW_DIRECTORY_ROLES, 'ADMIN'] } } } }
      ]
    },
    select: { id: true, name: true, membershipFeeStatus: true, membershipStatus: true },
    orderBy: { name: 'asc' }
  })
  const canViewBadges = hasPermission(role, 'badges.readAll')
  const badgeCounts = canViewBadges && members.length
    ? await prisma.badgeCompletion.groupBy({
        by: ['userId'],
        where: { userId: { in: members.map((member) => member.id) } },
        _count: { _all: true }
      })
    : []
  const badgeCountByMember = new Map(badgeCounts.map((item) => [item.userId, item._count._all]))

  return (
    <CrewMemberDirectory
      members={members.map((member) => ({
        id: member.id,
        name: member.name || 'Unnamed member',
        badgeCount: badgeCountByMember.get(member.id) || 0,
        membershipFeeStatus: member.membershipFeeStatus,
        membershipStatus: member.membershipStatus || 'pending'
      }))}
      canManageAccounts={hasPermission(role, 'members.assignRole')}
      canViewBadges={canViewBadges}
      canMarkFees={hasPermission(role, 'members.fee.markPaid')}
      canMarkUnpaid={hasPermission(role, 'members.fee.markUnpaid')}
    />
  )
}
