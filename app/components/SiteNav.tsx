'use client'

import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession, signOut } from 'next-auth/react'
import { Home, LayoutDashboard, User, LogOut, Users, WalletCards, Package, Images, BadgeCheck, CalendarDays, Menu, X, Bell, ChevronDown } from 'lucide-react'
import { theme } from '@/lib/theme'
import { hasPermission } from '@/lib/permissions'

const C = theme

function initials(name: string) {
  return String(name || 'M')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || 'M'
}

// Rendered once in the root layout so every page — dashboard, profile,
// admin, admin/users — has the same way back to everywhere else. Without
// this, each page only had whatever links it happened to hardcode, and
// several (profile, admin/users) had none at all.
export default function SiteNav() {
  const pathname = usePathname()
  const { data: session } = useSession()
  const [menuOpen, setMenuOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [memberNavTab, setMemberNavTab] = useState('home')
  const [unreadCount, setUnreadCount] = useState(0)
  const menuRef = useRef<HTMLDivElement>(null)
  const moreRef = useRef<HTMLDivElement>(null)
  const mobileToggleRef = useRef<HTMLButtonElement>(null)
  const mobileDrawerRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  useEffect(() => {
    if (!mobileMenuOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusable = mobileDrawerRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
    focusable?.[0]?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false)
        mobileToggleRef.current?.focus()
        return
      }
      if (event.key === 'Tab' && focusable?.length) {
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [mobileMenuOpen])

  useEffect(() => {
    setMobileMenuOpen(false)
    setMenuOpen(false)
    setMoreOpen(false)
  }, [pathname])

  const sessionEmail = (session as any)?.user?.email
  const mustChangePassword = (session as any)?.user?.mustChangePassword
  const canLoadNotifications = !!sessionEmail && !mustChangePassword && pathname !== '/change-password'
  useEffect(() => {
    if (!canLoadNotifications) {
      setUnreadCount(0)
      return
    }

    let active = true
    const loadUnreadCount = async () => {
      try {
        const response = await fetch('/api/notifications')
        if (!response.ok) {
          const data = await response.json()
          throw new Error(data?.error || `Unable to load unread notifications (HTTP ${response.status}).`)
        }
        const data = await response.json()
        if (active) setUnreadCount(Number(data.unreadCount) || 0)
      } catch (error) {
        console.error('notification badge load failed', error)
      }
    }
    const refresh = () => { void loadUnreadCount() }
    refresh()
    const interval = window.setInterval(refresh, 60_000)
    window.addEventListener('panthera-notifications-updated', refresh)
    return () => {
      active = false
      window.clearInterval(interval)
      window.removeEventListener('panthera-notifications-updated', refresh)
    }
  }, [sessionEmail, canLoadNotifications])

  useEffect(() => {
    const updateMemberTab = () => {
      if (pathname === '/profile') {
        setMemberNavTab('profile')
        return
      }
      const requestedTab = new URLSearchParams(window.location.search).get('tab')
      setMemberNavTab(['events', 'badges', 'profile'].includes(requestedTab || '') ? requestedTab || 'home' : 'home')
    }
    updateMemberTab()
    window.addEventListener('popstate', updateMemberTab)
    return () => window.removeEventListener('popstate', updateMemberTab)
  }, [pathname])

  // No session yet, or on the login/landing page: don't show an app nav.
  if (!session || mustChangePassword || pathname === '/' || pathname === '/change-password' || pathname?.startsWith('/access-denied')) return null

  const role = (session as any)?.user?.role || 'MEMBER'
  const isAdmin = hasPermission(role, 'members.assignRole')
  const canViewMemberDirectory = hasPermission(role, 'members.read')
  const canViewTreasury = hasPermission(role, 'treasury.read')
  const canViewBadges = hasPermission(role, 'badges.readAll')
  const canAccessBadges = hasPermission(role, 'badges.readOwn') || canViewBadges
  const canViewInventory = hasPermission(role, 'inventory.read')
  const canViewGallery = hasPermission(role, 'gallery.readPublic')
  const primaryLinks = [
    isAdmin
      ? { href: '/admin', label: 'Dashboard', icon: LayoutDashboard }
      : { href: '/dashboard', label: 'Dashboard', icon: Home },
    ...(canViewMemberDirectory ? [{
      href: isAdmin ? '/admin/users' : '/admin/members',
      label: 'Members',
      icon: Users
    }] : []),
    ...(canViewTreasury ? [{ href: '/admin/treasury', label: 'Treasury', icon: WalletCards }] : [])
  ]
  const resourceLinks = [
    ...(canViewInventory ? [{ href: '/admin/inventory', label: 'Inventory', icon: Package }] : []),
    ...(canViewGallery ? [{ href: '/admin/gallery', label: 'Gallery', icon: Images }] : []),
    ...(canAccessBadges ? [{
      href: canViewBadges ? '/admin/badges' : '/dashboard?tab=badges',
      label: 'Badges',
      icon: BadgeCheck
    }] : [])
  ]
  const linkIsActive = (href: string) => pathname === href
    || (href !== '/dashboard' && href !== '/admin' && pathname?.startsWith(`${href}/`))
  const mobileMemberLinks = [
    { href: '/dashboard', tab: 'home', label: 'Home', icon: Home },
    { href: '/dashboard?tab=events', tab: 'events', label: 'Events', icon: CalendarDays },
    ...(canAccessBadges ? [{ href: '/dashboard?tab=badges', tab: 'badges', label: 'Badges', icon: BadgeCheck }] : []),
    { href: '/dashboard?tab=profile', tab: 'profile', label: 'Profile', icon: User }
  ]
  const showMemberBottomNav = !isAdmin && (pathname === '/dashboard' || pathname === '/profile')

  return (
    <div className="site-nav-shell">
      <div
        className={showMemberBottomNav ? 'site-nav member-nav-header' : 'site-nav'}
        style={{
          position: 'sticky', top: 0, zIndex: 30,
          background: 'rgba(255,255,255,0.9)', backdropFilter: 'blur(6px)',
          borderBottom: `1px solid ${C.border}`,
          padding: '10px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between'
        }}
      >
      <button
        ref={mobileToggleRef}
        type="button"
        className="site-nav-toggle"
        aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={mobileMenuOpen}
        aria-controls="site-nav-mobile-drawer"
        onClick={() => setMobileMenuOpen((open) => !open)}
      >
        {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
      </button>
      <div className="site-nav-brand-and-links">
        <div className="site-nav-brand">
          <img src="/pantheralogo.png" alt="" />
          <span className="site-nav-brand-name">Panthera Rover Crew</span>
        </div>
        <nav className="site-nav-links" aria-label="Primary navigation" style={{ display: 'flex', alignItems: 'center', gap: 4, overflow: 'visible', minWidth: 0 }}>
          {primaryLinks.map(({ href, label, icon: Icon }) => {
            const active = linkIsActive(href)
            return (
              <Link
                key={href}
                href={href}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  fontSize: 12.5, fontWeight: 500, textDecoration: 'none',
                  padding: '7px 12px', borderRadius: 6, whiteSpace: 'nowrap',
                  color: active ? theme.forest950 : C.muted,
                  background: active ? theme.gold500 : 'transparent'
                }}
              >
                <Icon size={13} />
                {label}
              </Link>
            )
          })}
          {resourceLinks.length ? (
            <div ref={moreRef} style={{ position: 'relative', flexShrink: 0 }}>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((open) => !open)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  border: 0, borderRadius: 6, padding: '7px 12px',
                  background: resourceLinks.some(({ href }) => linkIsActive(href)) ? theme.gold500 : 'transparent',
                  color: resourceLinks.some(({ href }) => linkIsActive(href)) ? theme.forest950 : C.muted,
                  fontSize: 12.5, fontWeight: 500, cursor: 'pointer', whiteSpace: 'nowrap'
                }}
              >
                Resources <ChevronDown size={14} aria-hidden="true" />
              </button>
              {moreOpen ? (
                <div role="menu" aria-label="Crew resources" style={{ position: 'absolute', top: 'calc(100% + 6px)', left: 0, zIndex: 40, minWidth: 180, padding: 5, border: `1px solid ${C.border}`, borderRadius: 10, background: '#fff', boxShadow: '0 12px 32px rgba(18,36,53,0.16)' }}>
                  {resourceLinks.map(({ href, label, icon: Icon }) => (
                    <Link
                      key={href}
                      href={href}
                      role="menuitem"
                      onClick={() => setMoreOpen(false)}
                      style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '10px 11px', borderRadius: 7, color: C.text, fontSize: 13, textDecoration: 'none', whiteSpace: 'nowrap' }}
                    >
                      <Icon size={15} aria-hidden="true" />{label}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </nav>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexShrink: 0 }}>
        {role !== 'PENDING' ? (
          <Link
            href="/notifications"
            aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
            title="Notifications"
            style={{
              position: 'relative', display: 'grid', width: 36, height: 36, placeItems: 'center',
              border: `1px solid ${C.border}`, borderRadius: '50%', textDecoration: 'none',
              color: pathname === '/notifications' ? theme.forest950 : C.muted,
              background: pathname === '/notifications' ? theme.gold500 : '#fff'
            }}
          >
            <Bell size={17} aria-hidden="true" />
            {unreadCount > 0 ? (
              <span aria-hidden="true" style={{ position: 'absolute', top: -4, right: -5, minWidth: 16, height: 16, padding: '0 3px', borderRadius: 999, background: C.danger, color: '#fff', fontSize: 9, lineHeight: '16px', textAlign: 'center', fontWeight: 700 }}>
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            ) : null}
          </Link>
        ) : null}
      <div ref={menuRef} className="site-nav-account">
        <button
          type="button"
          aria-label="Open account menu"
          aria-expanded={menuOpen}
          className="site-nav-user"
          onClick={() => setMenuOpen((v) => !v)}
          style={{
            background: 'rgba(46,155,236,0.12)', border: `1px solid ${C.border}`,
            color: theme.gold600, fontSize: 12, fontWeight: 700,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', padding: 0
          }}
        >
          {initials((session as any)?.user?.name)}
        </button>

        {menuOpen && (
          <div
            style={{
              position: 'absolute', right: 0, top: 36,
              background: '#fff', border: `1px solid ${C.border}`,
              borderRadius: 12, minWidth: 220, overflow: 'hidden',
              boxShadow: '0 12px 32px rgba(18,36,53,0.16)'
            }}
          >
            <div style={{ padding: '14px 16px', borderBottom: `1px solid ${C.border}` }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{(session as any)?.user?.name || 'Member'}</div>
            <div style={{ fontSize: 11.5, color: C.muted, marginTop: 3, overflowWrap: 'anywhere' }}>{(session as any)?.user?.email}</div>
            </div>
            <Link
              href="/profile"
              onClick={() => setMenuOpen(false)}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                minHeight: 44, padding: '10px 16px', fontSize: 13, color: C.text,
                textDecoration: 'none'
              }}
            >
              <User size={13} />
              Profile
            </Link>
            <button
              onClick={() => signOut({ callbackUrl: '/' })}
              style={{
                width: '100%', background: 'none', border: 'none', cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: 8,
                minHeight: 44, padding: '10px 16px', fontSize: 13, color: theme.danger, textAlign: 'left'
              }}
            >
              <LogOut size={13} />
              Sign out
            </button>
          </div>
        )}
      </div>
      </div>
      </div>
      {mobileMenuOpen && <>
        <button
          type="button"
          className="site-nav-drawer-backdrop"
          aria-label="Close navigation menu"
          onClick={() => setMobileMenuOpen(false)}
        />
        <aside ref={mobileDrawerRef} id="site-nav-mobile-drawer" className="site-nav-drawer" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="site-nav-drawer-brand">
            <img src="/pantheralogo.png" alt="" />
            <div>
              <strong>Panthera Rover Crew</strong>
              <span>Kenyatta University</span>
            </div>
          </div>
          <div className="site-nav-drawer-section-label">Workspace</div>
          <nav className="site-nav-drawer-links">
            {primaryLinks.map(({ href, label, icon: Icon }) => {
              const active = linkIsActive(href)
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className={active ? 'site-nav-drawer-link active' : 'site-nav-drawer-link'}
                >
                  <Icon size={19} aria-hidden="true" />
                  {label}
                </Link>
              )
            })}
          </nav>
          {resourceLinks.length ? (
            <>
              <div className="site-nav-drawer-section-label">Crew resources</div>
              <nav className="site-nav-drawer-links" aria-label="Crew resources">
                {resourceLinks.map(({ href, label, icon: Icon }) => {
                  const active = linkIsActive(href)
                  return (
                    <Link
                      key={href}
                      href={href}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setMobileMenuOpen(false)}
                      className={active ? 'site-nav-drawer-link active' : 'site-nav-drawer-link'}
                    >
                      <Icon size={19} aria-hidden="true" />
                      {label}
                    </Link>
                  )
                })}
              </nav>
            </>
          ) : null}
          <div className="site-nav-drawer-account">
            <span className="site-nav-drawer-section-label">Account</span>
            <div className="site-nav-drawer-user">
              <span className="site-nav-drawer-avatar">{initials((session as any)?.user?.name)}</span>
              <span className="site-nav-drawer-user-details">
                <strong>{(session as any)?.user?.name || 'Member'}</strong>
                <span>{(session as any)?.user?.email}</span>
              </span>
            </div>
            <Link href="/profile" onClick={() => setMobileMenuOpen(false)} className="site-nav-drawer-link">
              <User size={19} aria-hidden="true" />
              Profile
            </Link>
            <button type="button" className="site-nav-drawer-link sign-out" onClick={() => signOut({ callbackUrl: '/' })}>
              <LogOut size={19} aria-hidden="true" />
              Sign out
            </button>
          </div>
        </aside>
      </>}
      {showMemberBottomNav && (
        <nav className="member-bottom-nav" aria-label="Member navigation">
          {mobileMemberLinks.map(({ href, tab, label, icon: Icon }) => {
            const active = memberNavTab === tab
            return (
              <Link
                key={tab}
                href={href}
                aria-current={active ? 'page' : undefined}
                onClick={(event) => {
                  setMemberNavTab(tab)
                  if (pathname === '/dashboard' && href.startsWith('/dashboard')) {
                    event.preventDefault()
                    const url = new URL(window.location.href)
                    if (tab === 'home') url.searchParams.delete('tab')
                    else url.searchParams.set('tab', tab)
                    window.history.pushState(null, '', `${url.pathname}${url.search}${url.hash}`)
                    window.dispatchEvent(new CustomEvent('panthera-member-tab-change', { detail: tab }))
                  }
                }}
                className={active ? 'member-bottom-nav-link active' : 'member-bottom-nav-link'}
              >
                <Icon size={19} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            )
          })}
        </nav>
      )}
    </div>
  )
}
