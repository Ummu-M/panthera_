'use client'

import { type FormEvent, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { theme } from '@/lib/theme'

const C = theme

const passwordChecks = (password: string) => [
  { label: 'At least 12 characters', valid: password.length >= 12 },
  { label: 'An uppercase and a lowercase letter', valid: /[A-Z]/.test(password) && /[a-z]/.test(password) },
  { label: 'At least one number', valid: /\d/.test(password) }
]

export default function PasswordSettings({ initialUsername = '' }: { initialUsername?: string | null }) {
  const [savedUsername, setSavedUsername] = useState(initialUsername?.toLowerCase() || '')
  const [username, setUsername] = useState(initialUsername?.toLowerCase() || '')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [confirmationVisible, setConfirmationVisible] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const checks = passwordChecks(password)
  const validPassword = checks.every((check) => check.valid)
  const usernameValid = /^[a-z0-9_]{3,20}$/.test(username)
  const passwordProvided = password.length > 0 || confirmation.length > 0
  const hasChanges = username !== savedUsername || passwordProvided

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setMessage('')
    setError('')
    if (!usernameValid) {
      setError('Username must be 3-20 characters using lowercase letters, numbers, or underscores.')
      return
    }
    if (passwordProvided && !validPassword) {
      setError('Choose a password that meets all the listed requirements.')
      return
    }
    if (passwordProvided && password !== confirmation) {
      setError('The passwords do not match.')
      return
    }
    if (!hasChanges) {
      setError('Enter a new username or password to update.')
      return
    }

    setSaving(true)
    try {
      const body: { username: string; password?: string } = { username }
      if (passwordProvided) body.password = password
      const response = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      const data = await response.json()
      if (!response.ok) {
        setError(data?.error || 'Unable to save your password.')
        return
      }
      setSavedUsername(username)
      setPassword('')
      setConfirmation('')
      setMessage('Account credentials saved.')
    } catch {
      setError('Unable to save your password right now.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section style={{ marginTop: 24, padding: 28, border: `1px solid ${C.border}`, borderRadius: 16, background: '#fff', boxShadow: '0 14px 36px rgba(18,36,53,0.08)' }}>
      <h2 style={{ margin: '0 0 8px', color: C.text, fontSize: 21, fontFamily: 'var(--font-display)', fontWeight: 500 }}>Set / Change Password</h2>
      <p style={{ margin: '0 0 18px', color: C.muted, fontSize: 14, lineHeight: 1.6 }}>
        Choose a username and set or change your password. You must be signed in to update these credentials.
      </p>
      <form onSubmit={submit} style={{ display: 'grid', gap: 12, maxWidth: 520 }}>
        <label style={{ color: C.text, fontSize: 13, fontWeight: 600 }}>
          Username
          <input
            type="text"
            autoComplete="username"
            minLength={3}
            maxLength={20}
            value={username}
            onChange={(event) => setUsername(event.target.value.toLowerCase())}
            aria-describedby="profile-username-hint"
            style={{ ...passwordInputStyle, paddingRight: 13, marginTop: 6 }}
            required
          />
          <span id="profile-username-hint" style={{ display: 'block', marginTop: 5, color: username && !usernameValid ? C.danger : C.muted, fontSize: 11 }}>
            3-20 lowercase letters, numbers, or underscores.
          </span>
        </label>
        <label style={{ color: C.text, fontSize: 13, fontWeight: 600 }}>
          New password (optional)
          <span style={passwordFieldStyle}>
            <input
              type={passwordVisible ? 'text' : 'password'}
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              style={passwordInputStyle}
            />
            <button type="button" onClick={() => setPasswordVisible((visible) => !visible)} aria-label={passwordVisible ? 'Hide new password' : 'Show new password'} style={visibilityButtonStyle}>
              {passwordVisible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </span>
        </label>
        <ul style={{ margin: '-4px 0 0', paddingLeft: 19, color: C.muted, fontSize: 11.5, lineHeight: 1.8 }}>
          {checks.map((check) => <li key={check.label} style={{ color: check.valid ? '#26734d' : C.muted }}>{check.valid ? '✓ ' : '• '}{check.label}</li>)}
        </ul>
        <label style={{ color: C.text, fontSize: 13, fontWeight: 600 }}>
          Confirm new password
          <span style={passwordFieldStyle}>
            <input
              type={confirmationVisible ? 'text' : 'password'}
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              style={passwordInputStyle}
            />
            <button type="button" onClick={() => setConfirmationVisible((visible) => !visible)} aria-label={confirmationVisible ? 'Hide confirmation password' : 'Show confirmation password'} style={visibilityButtonStyle}>
              {confirmationVisible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </span>
        </label>
        {message ? <p role="status" style={{ margin: 0, color: '#26734d', fontSize: 13 }}>{message}</p> : null}
        {error ? <p role="alert" style={{ margin: 0, color: C.danger, fontSize: 13 }}>{error}</p> : null}
        <button type="submit" disabled={saving || !usernameValid || !hasChanges || (passwordProvided && (!validPassword || password !== confirmation))} style={{ width: '100%', maxWidth: 520, minHeight: 46, border: 0, borderRadius: 9, background: saving ? C.muted : C.gold600, color: '#fff', fontWeight: 700, cursor: saving ? 'wait' : 'pointer' }}>
          {saving ? 'Saving…' : 'Save credentials'}
        </button>
      </form>
    </section>
  )
}

const passwordFieldStyle = {
  position: 'relative' as const,
  display: 'block',
  marginTop: 6
}

const passwordInputStyle = {
  width: '100%',
  boxSizing: 'border-box' as const,
  minHeight: 46,
  padding: '11px 44px 11px 13px',
  border: `1px solid ${C.border}`,
  borderRadius: 9,
  background: '#f7fbfe',
  color: C.text,
  font: '400 14px var(--font-body)'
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
