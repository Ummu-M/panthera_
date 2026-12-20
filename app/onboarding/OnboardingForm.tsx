'use client'

import { type FormEvent, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Eye, EyeOff } from 'lucide-react'
import { theme } from '@/lib/theme'

const C = theme
const REGISTRATION_NUMBER_PATTERN = /^[A-Z0-9]{2,5}\/\d{3,6}\/\d{4}$/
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

export default function OnboardingForm({ fullName, email }: { fullName: string; email: string }) {
  const router = useRouter()
  const { update } = useSession()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [confirmationVisible, setConfirmationVisible] = useState(false)
  const [registrationNumber, setRegistrationNumber] = useState('')
  const [phone, setPhone] = useState('')
  const [yearOfStudy, setYearOfStudy] = useState('')
  const [crewPasscode, setCrewPasscode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const registrationNumberValid = REGISTRATION_NUMBER_PATTERN.test(registrationNumber)
  const usernameValid = /^[a-z0-9_]{3,20}$/.test(username)
  const passwordChecks = [
    password.length >= 12,
    /[A-Z]/.test(password) && /[a-z]/.test(password),
    /\d/.test(password)
  ]
  const passwordValid = passwordChecks.every(Boolean)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    if (!registrationNumberValid) {
      setError('Use the KU format shown, for example E35/1234/2023.')
      return
    }
    if (!usernameValid) {
      setError('Use a username with 3-20 lowercase letters, numbers, or underscores.')
      return
    }
    if (!passwordValid || password !== passwordConfirmation) {
      setError(password !== passwordConfirmation
        ? 'The passwords do not match.'
        : 'Choose a password that meets all the listed requirements.')
      return
    }

    setLoading(true)
    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, registrationNumber, phone, yearOfStudy, crewPasscode })
      })
      const data = await response.json()
      if (!response.ok) {
        setError(data?.error || 'Unable to save your onboarding details.')
        return
      }

      await update()
      router.replace(data.status === 'approved' ? '/dashboard' : '/pending-approval')
    } catch {
      setError('Unable to complete onboarding right now. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main style={{ minHeight: '100vh', padding: '24px 16px', background: `linear-gradient(180deg, ${C.forest950} 0%, ${C.forest900} 100%)` }}>
      <section style={{ width: 'min(100%, 560px)', margin: '32px auto', padding: 'clamp(22px, 5vw, 36px)', border: `1px solid ${C.border}`, borderRadius: 18, background: '#fff', color: C.text, boxShadow: '0 20px 60px rgba(18,36,53,0.12)' }}>
        <div style={{ color: C.gold600, fontSize: 11, fontWeight: 700, letterSpacing: '.12em', textTransform: 'uppercase' }}>Kenyatta University Panthera Rover Crew</div>
        <h1 style={{ margin: '20px 0 6px', fontSize: 28, fontFamily: 'var(--font-display)' }}>Complete your registration</h1>
        <p style={{ margin: '0 0 18px', color: C.muted, fontSize: 13, lineHeight: 1.6 }}>
          Your name and KU email are from your verified Google profile and cannot be edited here.
        </p>
        <div style={{ marginBottom: 18, padding: 13, borderRadius: 9, background: '#f7fbfe', fontSize: 13 }}>
          <strong>{fullName}</strong><br />
          <span style={{ color: C.muted }}>{email}</span>
        </div>
        <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
          <label style={{ fontSize: 12.5, fontWeight: 600 }}>
            Username
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value.toLowerCase())}
              placeholder="e.g. rover_scout23"
              autoComplete="username"
              minLength={3}
              maxLength={20}
              required
              aria-describedby="username-format-hint"
              style={{ ...inputStyle, borderColor: username && !usernameValid ? C.danger : C.border }}
            />
            <span id="username-format-hint" style={{ display: 'block', marginTop: 5, color: username && !usernameValid ? C.danger : C.muted, fontSize: 11 }}>
              3-20 lowercase letters, numbers, or underscores.
            </span>
          </label>
          <label style={{ fontSize: 12.5, fontWeight: 600 }}>
            Password
            <span style={{ position: 'relative', display: 'block', marginTop: 6 }}>
              <input
                type={passwordVisible ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
                style={{ ...inputStyle, marginTop: 0, paddingRight: 44 }}
              />
              <button type="button" onClick={() => setPasswordVisible((visible) => !visible)} aria-label={passwordVisible ? 'Hide password' : 'Show password'} style={{ position: 'absolute', top: '50%', right: 9, transform: 'translateY(-50%)', display: 'grid', placeItems: 'center', padding: 5, border: 0, background: 'transparent', color: C.muted, cursor: 'pointer' }}>
                {passwordVisible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
              </button>
            </span>
            <span style={{ display: 'block', marginTop: 5, color: C.muted, fontSize: 11 }}>
              {passwordChecks.map((valid, index) => `${valid ? '✓' : '•'} ${['12+ characters', 'uppercase and lowercase letters', 'a number'][index]}`).join(' · ')}
            </span>
          </label>
          <label style={{ fontSize: 12.5, fontWeight: 600 }}>
            Confirm password
            <span style={{ position: 'relative', display: 'block', marginTop: 6 }}>
              <input
                type={confirmationVisible ? 'text' : 'password'}
                value={passwordConfirmation}
                onChange={(event) => setPasswordConfirmation(event.target.value)}
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
                style={{ ...inputStyle, marginTop: 0, paddingRight: 44 }}
              />
              <button type="button" onClick={() => setConfirmationVisible((visible) => !visible)} aria-label={confirmationVisible ? 'Hide password confirmation' : 'Show password confirmation'} style={{ position: 'absolute', top: '50%', right: 9, transform: 'translateY(-50%)', display: 'grid', placeItems: 'center', padding: 5, border: 0, background: 'transparent', color: C.muted, cursor: 'pointer' }}>
                {confirmationVisible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
              </button>
            </span>
          </label>
          <label style={{ fontSize: 12.5, fontWeight: 600 }}>
            KU registration number
            <input
              value={registrationNumber}
              onChange={(event) => setRegistrationNumber(event.target.value.toUpperCase())}
              placeholder="E35/1234/2023"
              autoComplete="off"
              maxLength={18}
              required
              aria-describedby="registration-format-hint"
              style={{ ...inputStyle, borderColor: registrationNumber && !registrationNumberValid ? C.danger : C.border }}
            />
            <span id="registration-format-hint" style={{ display: 'block', marginTop: 5, color: registrationNumber && !registrationNumberValid ? C.danger : C.muted, fontSize: 11 }}>
              Format: 2–5 letters/numbers, slash, 3–6 digits, slash, 4-digit year (e.g. E35/1234/2023).
            </span>
          </label>
          <label style={{ fontSize: 12.5, fontWeight: 600 }}>
            WhatsApp phone number
            <input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="0712 345 678" autoComplete="tel" required style={inputStyle} />
          </label>
          <label style={{ fontSize: 12.5, fontWeight: 600 }}>
            Year of study
            <select value={yearOfStudy} onChange={(event) => setYearOfStudy(event.target.value)} required style={inputStyle}>
              <option value="">Select year</option>
              <option value="1">1st year</option>
              <option value="2">2nd year</option>
              <option value="3">3rd year</option>
              <option value="4">4th year</option>
              <option value="5">Postgraduate</option>
            </select>
          </label>
          <label style={{ fontSize: 12.5, fontWeight: 600 }}>
            Crew passcode (optional)
            <input value={crewPasscode} onChange={(event) => setCrewPasscode(event.target.value)} autoComplete="off" maxLength={128} style={inputStyle} />
            <span style={{ display: 'block', marginTop: 5, color: C.muted, fontSize: 11 }}>Without a valid passcode, your registration waits for leader approval.</span>
          </label>
          {error ? <p role="alert" style={{ margin: 0, color: C.danger, fontSize: 12.5 }}>{error}</p> : null}
          <button type="submit" disabled={loading || !registrationNumberValid || !usernameValid || !passwordValid || password !== passwordConfirmation} style={{ width: '100%', minHeight: 48, marginTop: 4, padding: '12px 16px', border: 0, borderRadius: 9, background: loading ? C.muted : C.gold600, color: '#fff', fontWeight: 700, cursor: loading ? 'wait' : 'pointer' }}>
            {loading ? 'Submitting…' : 'Submit registration'}
          </button>
        </form>
      </section>
    </main>
  )
}
