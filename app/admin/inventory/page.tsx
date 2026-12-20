import { getServerSession } from 'next-auth/next'
import { authOptions } from '../../lib/auth'
import { prisma } from '@/lib/prisma'
import { theme } from '@/lib/theme'
import InventoryPanel from './InventoryPanel'
import { hasPermission } from '@/lib/permissions'

const C = theme

export default async function InventoryPage() {
  const session = await getServerSession(authOptions as any)
  const role = (session as any)?.user?.role
  if (!hasPermission(role, 'inventory.read')) return <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: C.forest950, color: C.text }}>Access denied</main>
  const items = await prisma.inventoryItem.findMany({ orderBy: { createdAt: 'desc' } })
  return <main style={{ minHeight: '100vh', background: `linear-gradient(180deg, ${C.forest950} 0%, ${C.forest900} 100%)`, color: C.text, padding: '32px 24px', fontFamily: 'var(--font-body)' }}><div style={{ maxWidth: 1200, margin: '0 auto' }}><header style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', paddingBottom: 20, borderBottom: `1px solid ${C.border}` }}><div><div style={{ letterSpacing: '.16em', fontSize: 10.5, color: C.gold500, textTransform: 'uppercase', fontWeight: 600 }}>Panthera</div><h1 style={{ margin: '2px 0 0', fontSize: 25, fontFamily: 'var(--font-display)', fontWeight: 500 }}>Inventory</h1></div></header><InventoryPanel initialItems={items.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() }))} /></div></main>
}
