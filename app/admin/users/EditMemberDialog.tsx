'use client'

import { FormEvent, useState } from 'react'
import { APP_ROLES } from '@/lib/permissions'
import { theme } from '@/lib/theme'

const C = theme
const ROLE_LABELS: Record<string, string> = {
  SYSTEM_ADMIN: 'System Administrator',
  OG: 'Organising Secretary',
  TREASURER: 'Treasurer',
  RSL: 'Rover Scout Leader',
  PATRON: 'Patron',
  MEMBER: 'Member',
  SECRETARY: 'Secretary',
  QUARTERMASTER: 'Quartermaster',
  DISCIPLINARIAN: 'Disciplinarian',
  CREW_LEADER: 'Crew Leader',
  ASSISTANT_CREW_LEADER: 'Assistant Crew Leader'
}

const inputStyle = {
  width: '100%',
  boxSizing: 'border-box' as const,
  minHeight: 44,
  marginTop: 6,
  padding: '10px 12px',
  border: `1px solid ${C.border}`,
  borderRadius: 8,
  background: '#f7fbfe',
  color: C.text,
  font: '400 13px var(--font-body)'
}

type EditableMember = {
  id: string
  name: string | null
  username: string | null
  registrationNumber: string | null
  yearOfStudy: number | null
  role: string | null
  membershipStatus: string | null
}

type UpdatedDetails = {
  id: string
  username: string | null
  registrationNumber: string | null
  yearOfStudy: number | null
  role: string | null
  membershipStatus: string | null
}

export default function EditMemberDialog({
  member,
  onClose,
  onSaved
}: {
  member: EditableMember
  onClose: () => void
  onSaved: (member: UpdatedDetails) => void
}) {
  const [username, setUsername] = useState(member.username || '')
  const [registrationNumber, setRegistrationNumber] = useState(member.registrationNumber || '')
  const [yearOfStudy, setYearOfStudy] = useState(String(member.yearOfStudy || ''))
  const [role, setRole] = useState(member.role || 'MEMBER')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const isApproved = String(member.membershipStatus || '').toLowerCase() === 'approved'

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      const response = await fetch('/api/admin/members', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: member.id,
          data: {
            username,
            registrationNumber,
            yearOfStudy,
            ...(isApproved ? { roleName: role } : {})
          }
        })
      })
      const data = await response.json()
      if (!response.ok) {
        setError(data?.error || 'Unable to save member details.')
        return
      }
      if (!data.member) throw new Error('The server did not return the updated member.')
      onSaved({
        id: data.member.id,
        username: data.member.username,
        registrationNumber: data.member.registrationNumber,
        yearOfStudy: data.member.yearOfStudy,
        role: data.member.roleName,
        membershipStatus: data.member.status
      })
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to save member details.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose() }} style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'grid', placeItems: 'center', padding: 18, background: 'rgba(10,24,34,.58)' }}>
      <section role="dialog" aria-modal="true" aria-labelledby="edit-member-heading" style={{ width: 'min(100%, 520px)', maxHeight: '90vh', overflowY: 'auto', padding: 24, border: `1px solid ${C.border}`, borderRadius: 14, background: '#fff', boxShadow: '0 20px 60px rgba(0,0,0,.24)' }}>
        <h2 id="edit-member-heading" style={{ margin: 0, color: C.text, fontSize: 20 }}>Edit member details</h2>
        <p style={{ margin: '6px 0 16px', color: C.muted, fontSize: 13 }}>{member.name || 'Member'} · Account and registration details</p>
        <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
          <label style={{ color: C.text, fontSize: 12, fontWeight: 600 }}>
            Username
            <input value={username} onChange={(event) => setUsername(event.target.value.toLowerCase())} minLength={3} maxLength={20} required style={inputStyle} />
            <span style={{ display: 'block', marginTop: 4, color: C.muted, fontSize: 11 }}>3-20 lowercase letters, numbers, or underscores.</span>
          </label>
          <label style={{ color: C.text, fontSize: 12, fontWeight: 600 }}>
            KU registration number
            <input value={registrationNumber} onChange={(event) => setRegistrationNumber(event.target.value.toUpperCase())} placeholder="E35/1234/2023" maxLength={18} required style={inputStyle} />
            <span style={{ display: 'block', marginTop: 4, color: C.muted, fontSize: 11 }}>Format: E35/1234/2023</span>
          </label>
          <label style={{ color: C.text, fontSize: 12, fontWeight: 600 }}>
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
          <label style={{ color: C.text, fontSize: 12, fontWeight: 600 }}>
            Crew role
            <select value={role} onChange={(event) => setRole(event.target.value)} disabled={!isApproved} style={{ ...inputStyle, opacity: isApproved ? 1 : .65 }}>
              {APP_ROLES.map((value) => <option key={value} value={value}>{ROLE_LABELS[value]}</option>)}
            </select>
            {!isApproved ? <span style={{ display: 'block', marginTop: 4, color: C.muted, fontSize: 11 }}>Approve the application before assigning an access role.</span> : null}
          </label>
          {error ? <p role="alert" style={{ margin: 0, color: '#9b2c2c', fontSize: 12 }}>{error}</p> : null}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
            <button type="button" onClick={onClose} disabled={saving} style={{ border: `1px solid ${C.border}`, borderRadius: 8, padding: '9px 13px', background: '#fff', color: C.text }}>Cancel</button>
            <button type="submit" disabled={saving} style={{ border: 0, borderRadius: 8, padding: '9px 13px', background: saving ? C.muted : C.gold600, color: '#fff', fontWeight: 700 }}>{saving ? 'Saving…' : 'Save details'}</button>
          </div>
        </form>
      </section>
    </div>
  )
}
