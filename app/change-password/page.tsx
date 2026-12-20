'use client'

import { FormEvent, useState } from 'react'
import { useSession, signOut } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { theme } from '@/lib/theme'

const C = theme

export default function ChangePasswordPage() {
  const router = useRouter()
  const { status, update } = useSession()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setMessage('')
    if (password !== confirmPassword) {
      setMessage('The passwords do not match.')
      return
    }

    setSaving(true)
    try {
      const response = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      })
      const data = await response.json()
      if (!response.ok) {
        setMessage(data?.error || 'Unable to update your password.')
        return
      }
      const refreshedSession = await update()
      const refreshedUser = (refreshedSession as any)?.user
      if (refreshedUser?.membershipStatus === 'pending') router.replace('/pending-approval')
      else if (refreshedUser?.role === 'ADMIN' || refreshedUser?.role === 'SYSTEM_ADMIN') router.replace('/admin')
      else router.replace('/dashboard')
    } catch {
      setMessage('Unable to update your password. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: `linear-gradient(180deg, ${C.forest950} 0%, ${C.forest900} 100%)`, color: C.text }}>
      <form onSubmit={submit} style={{ width: 'min(100%, 460px)', background: '#fff', border: `1px solid ${C.border}`, borderRadius: 16, padding: 28, boxShadow: '0 14px 36px rgba(18,36,53,0.1)' }}>
        <div style={{ color: C.gold600, fontSize: 11, fontWeight: 700, letterSpacing: '.12em', textTransform: 'uppercase' }}>Kenyatta University Panthera Rover Crew</div>
        <h1 style={{ margin: '8px 0', fontSize: 25, fontFamily: 'var(--font-display)', fontWeight: 500 }}>Set a new password</h1>
        <p style={{ color: C.muted, fontSize: 13, lineHeight: 1.6 }}>Choose a strong password that only you know before continuing.</p>
        <label htmlFor="new-password" style={{ display: 'block', marginTop: 18, fontSize: 13, fontWeight: 600 }}>New password</label>
        <div style={passwordFieldStyle}>
          <input id="new-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={12} maxLength={128} required style={inputStyle} />
          <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide new password' : 'Show new password'} aria-pressed={showPassword} style={visibilityButtonStyle}>
            {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        </div>
        <label htmlFor="confirm-password" style={{ display: 'block', marginTop: 14, fontSize: 13, fontWeight: 600 }}>Confirm new password</label>
        <div style={passwordFieldStyle}>
          <input id="confirm-password" type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={12} maxLength={128} required style={inputStyle} />
          <button type="button" onClick={() => setShowConfirmPassword((visible) => !visible)} aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'} aria-pressed={showConfirmPassword} style={visibilityButtonStyle}>
            {showConfirmPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        </div>
        <p style={{ margin: '10px 0 0', color: C.muted, fontSize: 11.5 }}>Use at least 12 characters with uppercase, lowercase, and a number.</p>
        {message ? <p role="alert" style={{ color: C.danger, fontSize: 12.5 }}>{message}</p> : null}
        <button type="submit" disabled={saving || status !== 'authenticated'} style={{ width: '100%', marginTop: 18, padding: '12px 16px', border: 0, borderRadius: 9, background: C.gold500, color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
          {saving ? 'Saving…' : 'Save new password'}
        </button>
        <button type="button" onClick={() => void signOut({ callbackUrl: '/' })} style={{ width: '100%', marginTop: 8, padding: '10px 16px', border: 0, background: 'transparent', color: C.muted, cursor: 'pointer' }}>Sign out</button>
      </form>
    </main>
  )
}

const inputStyle = {
  width: '100%',
  boxSizing: 'border-box' as const,
  padding: '12px 13px',
  paddingRight: 44,
  border: `1px solid ${C.border}`,
  borderRadius: 9,
  background: '#f7fbfe',
  color: C.text,
  font: 'inherit'
}

const passwordFieldStyle = {
  position: 'relative' as const,
  marginTop: 6
}

const visibilityButtonStyle = {
  position: 'absolute' as const,
  top: '50%',
  right: 10,
  transform: 'translateY(-50%)',
  display: 'grid',
  placeItems: 'center',
  padding: 5,
  border: 0,
  background: 'transparent',
  color: C.muted,
  cursor: 'pointer'
}
