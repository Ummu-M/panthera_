import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  const roles = [
    { name: 'ADMIN', label: 'System Administrator' },
    { name: 'SYSTEM_ADMIN', label: 'System Administrator' },
    { name: 'MEMBER', label: 'Member' },
    { name: 'SECRETARY', label: 'Secretary' },
    { name: 'RSL', label: 'Rover Scout Leader' },
    { name: 'PATRON', label: 'Patron' },
    { name: 'OG', label: 'Organizing Secretary' },
    { name: 'TREASURER', label: 'Treasurer' },
    { name: 'QUARTERMASTER', label: 'Quartermaster' },
    { name: 'DISCIPLINARIAN', label: 'Disciplinarian' },
    { name: 'CREW_LEADER', label: 'Crew Leader' },
    { name: 'ASSISTANT_CREW_LEADER', label: 'Assistant Crew Leader' }
  ]

  for (const r of roles) {
    await prisma.role.upsert({
      where: { name: r.name },
      update: {},
      create: r
    })
  }

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  if (!adminEmail) throw new Error('Set ADMIN_EMAIL to the email address that should be a system administrator.')

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      membershipStatus: 'approved',
      role: { connect: { name: 'SYSTEM_ADMIN' } }
    },
    create: {
      email: adminEmail,
      name: 'System Admin',
      membershipStatus: 'approved',
      role: { connect: { name: 'SYSTEM_ADMIN' } }
    }
  })

  console.log('Seed finished')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
