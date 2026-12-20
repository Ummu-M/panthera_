'use client'

import { useState } from 'react'
import { signOut, useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Clock3, LogOut, RefreshCw } from 'lucide-react'
import { theme } from '@/lib/theme'

const C = theme

export default function PendingApprovalPage() {
  const router = useRouter()
  const { data: session, status, update } = useSession()
  const [refreshing, setRefreshing] = useState(false)
  const [message, setMessage] = useState('')
  const membershipStatus = (session?.user as { membershipStatus?: string } | undefined)?.membershipStatus

  const refreshStatus = async () => {
    setRefreshing(true)
    setMessage('')
    try {
      const refreshed = await update()
      const user = (refreshed as any)?.user
      if (user?.membershipStatus === 'approved') {
        router.replace(user.role === 'ADMIN' || user.role === 'SYSTEM_ADMIN' ? '/admin' : '/dashboard')
        return
      }
      if (user?.membershipStatus === 'rejected') {
        setMessage('Your application was not approved. Please contact a Scout Leader for help.')
      } else {
        setMessage('Your registration is still waiting for leader approval.')
      }
    } catch {
      setMessage('Unable to refresh your status right now. Please try again.')
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: `linear-gradient(180deg, ${C.forest950} 0%, ${C.forest900} 100%)` }}>
      <section style={{ width: 'min(100%, 480px)', padding: 'clamp(24px, 6vw, 40px)', border: `1px solid ${C.border}`, borderRadius: 18, background: '#fff', textAlign: 'center', boxShadow: '0 20px 60px rgba(18,36,53,0.12)' }}>
        <div style={{ width: 58, height: 58, margin: '0 auto 18px', display: 'grid', placeItems: 'center', borderRadius: '50%', background: 'rgba(46,155,236,0.1)', color: C.gold600 }}>
          {membershipStatus === 'approved' ? <CheckCircle2 size={30} /> : <Clock3 size={30} />}
        </div>
        <p style={{ margin: 0, color: C.gold600, fontSize: 11, fontWeight: 700, letterSpacing: '.12em', textTransform: 'uppercase' }}>Panthera Rover Crew</p>
        <h1 style={{ margin: '10px 0', color: C.text, fontSize: 28, fontFamily: 'var(--font-display)' }}>Registration complete</h1>
        <p style={{ margin: '0 auto', maxWidth: 360, color: C.muted, fontSize: 14, lineHeight: 1.7 }}>
          Your registration is waiting for a Scout Leader to review and approve it. You can check back here at any time.
        </p>
        {message ? <p role="status" style={{ margin: '16px 0 0', color: C.muted, fontSize: 12.5 }}>{message}</p> : null}
        <button type="button" onClick={() => void refreshStatus()} disabled={refreshing || status !== 'authenticated'} style={{ width: '100%', minHeight: 46, marginTop: 24, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, border: 0, borderRadius: 9, background: C.gold600, color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
          <RefreshCw size={16} aria-hidden="true" />{refreshing ? 'Refreshing…' : 'Refresh status'}
        </button>
        <button type="button" onClick={() => void signOut({ callbackUrl: '/login' })} style={{ width: '100%', minHeight: 44, marginTop: 8, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, border: `1px solid ${C.border}`, borderRadius: 9, background: '#fff', color: C.text, fontWeight: 600, cursor: 'pointer' }}>
          <LogOut size={16} aria-hidden="true" />Log out
        </button>
      </section>
    </main>
  )
}
