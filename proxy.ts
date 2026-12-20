import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { canSendNotifications, hasPermission } from '@/lib/permissions'

const PUBLIC_FILE = /\.(.*)$/

const rolePermissions: Record<string, string[]> = {
  PENDING: ['profile', 'admin/gallery'],
  SYSTEM_ADMIN: ['*'],
  ADMIN: ['*'],
  MEMBER: ['dashboard', 'profile', 'events', 'admin/gallery', 'notifications'],
  OG: ['dashboard', 'profile', 'events', 'admin/members', 'admin/gallery', 'notifications'],
  TREASURER: ['dashboard', 'profile', 'admin/members', 'admin/treasury', 'notifications'],
  RSL: ['dashboard', 'profile', 'admin/members', 'admin/gallery', 'admin/treasury', 'admin/inventory', 'notifications'],
  PATRON: ['dashboard', 'profile', 'admin/members', 'admin/gallery', 'admin/treasury', 'admin/inventory', 'notifications'],
  SECRETARY: ['dashboard', 'profile', 'admin/members', 'admin/gallery', 'notifications'],
  QUARTERMASTER: ['dashboard', 'profile', 'admin/members', 'admin/gallery', 'notifications'],
  DISCIPLINARIAN: ['dashboard', 'profile', 'admin/members', 'admin/gallery', 'notifications'],
  CREW_LEADER: ['dashboard', 'profile', 'admin/members', 'admin/gallery', 'notifications'],
  ASSISTANT_CREW_LEADER: ['dashboard', 'profile', 'admin/members', 'admin/gallery', 'notifications']
}

function hasAccess(role: string | undefined, pathname: string) {
  if (!role) return false
  const perms = rolePermissions[role]
  if (!perms) return false
  if (perms.includes('*')) return true
  return perms.some((p) => pathname.startsWith(`/${p}`) || pathname === `/`)
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl

  if (pathname.startsWith('/_next') || PUBLIC_FILE.test(pathname)) {
    return NextResponse.next()
  }

  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })

  if (pathname.startsWith('/api')) {
    if (pathname.startsWith('/api/auth')) return NextResponse.next()
    if (token?.mustChangePassword && pathname !== '/api/auth/change-password') {
      return NextResponse.json({ error: 'Change your password to continue.' }, { status: 403 })
    }
    return NextResponse.next()
  }

  if (pathname === '/change-password') {
    return token ? NextResponse.next() : NextResponse.redirect(new URL('/', req.url))
  }

  const protectedRoutePrefixes = [
    '/dashboard',
    '/profile',
    '/events',
    '/notifications',
    '/admin',
  ]
  if (
    token
    && String(token.membershipStatus || '').toLowerCase() === 'pending'
    && pathname !== '/pending-approval'
    && protectedRoutePrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  ) {
    return NextResponse.redirect(new URL('/pending-approval', req.url))
  }
  if (!protectedRoutePrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return NextResponse.next()
  }

  if (token?.mustChangePassword) {
    return NextResponse.redirect(new URL('/change-password', req.url))
  }

  if (pathname === '/' || pathname === '/privacy' || pathname === '/terms' || pathname === '/access-denied') {
    return NextResponse.next()
  }

  const savedRole = (token?.role as string | undefined) || (token ? 'MEMBER' : undefined)
  const role = savedRole === 'ORGANISING_SECRETARY' ? 'OG' : savedRole

  if (
    (pathname === '/dashboard' || pathname.startsWith('/dashboard/'))
    && hasPermission(role, 'members.assignRole')
  ) {
    return NextResponse.redirect(new URL('/admin', req.url))
  }

  if (pathname === '/admin/notifications' || pathname.startsWith('/admin/notifications/')) {
    if (canSendNotifications(role)) return NextResponse.next()
    const url = req.nextUrl.clone()
    url.pathname = '/access-denied'
    url.search = ''
    url.searchParams.set('callbackUrl', `${pathname}${req.nextUrl.search}`)
    return NextResponse.redirect(url)
  }

  if (!hasAccess(role, pathname)) {
    const url = req.nextUrl.clone()
    url.pathname = '/access-denied'
    url.search = ''
    url.searchParams.set('callbackUrl', `${pathname}${req.nextUrl.search}`)
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: '/:path*'
}
