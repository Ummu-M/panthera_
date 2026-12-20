'use client'

import { type FormEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { signIn, useSession } from 'next-auth/react'
import { Eye, EyeOff } from 'lucide-react'
import { FaGoogle } from 'react-icons/fa'
import { theme } from '@/lib/theme'

const C = theme

const formStyle = {
  width: 'min(100%, 560px)',
  margin: '32px auto',
  padding: 'clamp(22px, 5vw, 36px)',
  border: `1px solid ${C.border}`,
  borderRadius: 18,
  background: '#fff',
  color: C.text,
  boxShadow: '0 20px 60px rgba(18,36,53,0.12)'
} as const

const inputStyle = {
  width: '100%',
  minHeight: 46,
  boxSizing: 'border-box' as const,
  marginTop: 6,
  padding: '11px 13px',
  border: `1px solid ${C.border}`,
  borderRadius: 9,
  background: '#f7fbfe',
  color: C.text,
  font: '400 14px var(--font-body)'
}

const buttonStyle = {
  width: '100%',
  minHeight: 48,
  marginTop: 18,
  padding: '12px 16px',
  border: 0,
  borderRadius: 9,
  background: C.gold600,
  color: '#fff',
  fontWeight: 700,
  fontSize: 14,
  cursor: 'pointer'
} as const

const fieldStyle = {
  display: 'block',
  marginTop: 14,
  color: C.text,
  fontSize: 12.5,
  fontWeight: 600
} as const

function AuthFrame({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <main style={{ minHeight: '100vh', padding: '24px 16px', background: `linear-gradient(180deg, ${C.forest950} 0%, ${C.forest900} 100%)` }}>
      <section style={formStyle}>
        <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, color: C.text, textDecoration: 'none' }}>
          <Image src="/pantheralogo.png" width={42} height={42} alt="Panthera Rover Crew crest" style={{ borderRadius: '50%' }} />
          <span style={{ fontWeight: 700 }}>Panthera Rover Crew</span>
        </Link>
        <h1 style={{ margin: '24px 0 6px', fontSize: 28, fontFamily: 'var(--font-display)' }}>{title}</h1>
        <p style={{ margin: '0 0 22px', color: C.muted, fontSize: 13, lineHeight: 1.6 }}>{description}</p>
        {children}
      </section>
    </main>
  )
}

function PasswordInput({ id, label, value, onChange, autoComplete = 'new-password' }: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete?: string
}) {
  const [visible, setVisible] = useState(false)
  return (
    <>
      <label htmlFor={id} style={fieldStyle}>{label}</label>
      <span style={{ position: 'relative', display: 'block', marginTop: 6 }}>
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          minLength={autoComplete === 'current-password' ? undefined : 12}
          maxLength={128}
          style={{ ...inputStyle, paddingRight: 46 }}
          required
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', display: 'grid', placeItems: 'center', padding: 5, border: 0, background: 'transparent', color: C.muted, cursor: 'pointer' }}
        >
          {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </span>
    </>
  )
}

type SignInUser = {
  role?: string
  status?: string
  membershipStatus?: string | null
  username?: string | null
  mustChangePassword?: boolean
  needsRegistration?: boolean
}

type SignInSession = { user?: SignInUser } | null

export function LoginForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter()
  const { data: session, update, status } = useSession()
  const hasRouted = useRef(false)
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [showRecoveryHelp, setShowRecoveryHelp] = useState(false)
  const [loading, setLoading] = useState(false)

  const routeAfterSignIn = useCallback((user?: SignInUser) => {
    if (hasRouted.current) return
    const role = String(user?.role || '').toUpperCase()
    const membershipStatus = String(user?.status || user?.membershipStatus || '').toLowerCase()
    if (!role) {
      setError('Your account details could not be loaded. Please try again.')
      setLoading(false)
      return
    }

    hasRouted.current = true
    if (membershipStatus === 'rejected') router.replace('/access-denied')
    else if (user?.needsRegistration) router.replace('/onboarding')
    else if (membershipStatus === 'pending' || role === 'PENDING') router.replace('/pending-approval')
    else if (user?.mustChangePassword) router.replace('/change-password')
    else if (role === 'ADMIN' || role === 'SYSTEM_ADMIN') router.replace('/admin')
    else router.replace('/dashboard')
  }, [router])

  useEffect(() => {
    if (status !== 'authenticated' || !session?.user) return
    routeAfterSignIn((session as SignInSession)?.user)
  }, [routeAfterSignIn, session, status])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const result = await signIn('member-credentials', { usernameOrEmail: identifier.trim(), password, redirect: false })
      if (!result?.ok || result.error) {
        setError('Check your username or email and password. If you have only used Google, sign in with Google and set credentials in your profile.')
        return
      }

      const refreshed = await update()
      routeAfterSignIn((refreshed as SignInSession)?.user)
    } catch {
      setError('Unable to sign in right now. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthFrame title="Welcome back" description="Sign in to your Rover Crew account.">
      <form onSubmit={submit}>
        <label htmlFor="login-identifier" style={fieldStyle}>Username or Email</label>
        <input id="login-identifier" type="text" autoComplete="username" value={identifier} onChange={(event) => setIdentifier(event.target.value)} style={inputStyle} required />
        <PasswordInput id="login-password" label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
        <button
          type="button"
          aria-expanded={showRecoveryHelp}
          aria-controls="forgot-password-help"
          onClick={() => setShowRecoveryHelp((visible) => !visible)}
          style={{ display: 'block', marginTop: 8, padding: 0, border: 0, background: 'transparent', color: C.gold600, fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}
        >
          Forgot password?
        </button>
        {showRecoveryHelp ? (
          <p id="forgot-password-help" role="status" style={{ margin: '8px 0 0', padding: 12, borderRadius: 8, background: '#f7fbfe', color: C.muted, fontSize: 12.5, lineHeight: 1.6 }}>
            No problem! Click ‘Continue with Google’ using your KU email (@students.ku.ac.ke) to sign right in, then set a new password anytime in your Profile Settings.
          </p>
        ) : null}
        {error ? <p role="alert" style={{ color: C.danger, fontSize: 12.5 }}>{error}</p> : null}
        <button type="submit" disabled={loading} style={{ ...buttonStyle, opacity: loading ? 0.7 : 1 }}>
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
        {googleEnabled ? (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '18px 0', color: C.muted, fontSize: 11 }}>
              <span style={{ height: 1, flex: 1, background: C.border }} />
              <span>OR</span>
              <span style={{ height: 1, flex: 1, background: C.border }} />
            </div>
            <button
              type="button"
              onClick={() => void signIn('google', { callbackUrl: '/login' })}
              style={{ ...buttonStyle, marginTop: 0, border: `1px solid ${C.border}`, background: '#fff', color: C.text, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}
            >
              <FaGoogle aria-hidden="true" />Continue with Google
            </button>
          </>
        ) : null}
      <p style={{ margin: '20px 0 0', textAlign: 'center', color: C.muted, fontSize: 13 }}>
        New to the crew? <Link href="/register" style={{ color: C.gold600, fontWeight: 700 }}>Create an account</Link>
      </p>
    </AuthFrame>
  )
}

export function RegisterForm({ googleEnabled }: { googleEnabled: boolean }) {
  return (
    <AuthFrame title="Join the crew" description="Register with your verified Kenyatta University student Google account. Your name and email come from Google; a Scout Leader reviews your details before member access.">
      <p style={{ margin: 0, color: C.muted, fontSize: 13, lineHeight: 1.6 }}>
        Use an <strong>@students.ku.ac.ke</strong> account. The configured administrator email is also permitted.
      </p>
      {googleEnabled ? (
        <button
          type="button"
          onClick={() => void signIn('google', { callbackUrl: '/login' })}
          style={{ ...buttonStyle, border: `1px solid ${C.border}`, background: '#fff', color: C.text, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}
        >
          <FaGoogle aria-hidden="true" />Continue with Google
        </button>
      ) : (
        <p role="alert" style={{ color: C.danger, fontSize: 12.5 }}>Google sign-in is not configured. Please contact a crew administrator.</p>
      )}
      <p style={{ margin: '20px 0 0', textAlign: 'center', color: C.muted, fontSize: 13 }}>
        Already registered? <Link href="/login" style={{ color: C.gold600, fontWeight: 700 }}>Sign in</Link>
      </p>
    </AuthFrame>
  )
}
