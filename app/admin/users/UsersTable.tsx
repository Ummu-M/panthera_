'use client'

import { useState } from 'react'
import { theme } from '@/lib/theme'
import { hasPermission } from '@/lib/permissions'
import { formatCrewDate } from '@/lib/admin-formatters'
import EditMemberDialog from './EditMemberDialog'

const C = theme

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'System Administrator',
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

function getRoleValue(role: string | null) {
  if (role === 'ADMIN') return 'SYSTEM_ADMIN'
  if (role === 'ORGANISING_SECRETARY') return 'OG'
  return role && ROLE_LABELS[role] ? role : 'MEMBER'
}

type Member = {
  id: string
  name: string | null
  username: string | null
  email: string
  registrationNumber: string | null
  yearOfStudy: number | null
  phone: string | null
  school: string | null
  course: string | null
  role: string | null
  membershipStatus: string | null
  membershipFeeStatus: 'PAID' | 'UNPAID'
  paidAt: string | Date | null
  registrationFeePaid: boolean
  registrationFeeYear: number | null
  registrationFeeAmount: number | null
}

export default function UsersTable({ initialUsers, actorRole }: { initialUsers: Member[]; actorRole: string }) {
  const [users, setUsers] = useState(() => Array.from(new Map(initialUsers.map((user) => [user.id, user])).values()))
  const [savingId, setSavingId] = useState<string | null>(null)
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const canAssignRoles = hasPermission(actorRole, 'members.assignRole')
  const canEditMembers = hasPermission(actorRole, 'members.update')
  const canApproveMembers = hasPermission(actorRole, 'members.approve')
  const canRemoveMembers = hasPermission(actorRole, 'members.remove')
  const canMarkFees = hasPermission(actorRole, 'members.fee.markPaid')

  const approve = async (id: string) => {
    setSavingId(id)
    setError('')

    try {
      const response = await fetch('/api/admin/members', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, data: { membershipStatus: 'approved' } })
      })
      const data = await response.json()
      if (!response.ok) {
        setError(data?.error || 'Unable to approve application.')
        return
      }
      setUsers((current) => current.map((user) => user.id === id ? { ...user, membershipStatus: 'approved' } : user))
    } catch {
      setError('Unable to approve application.')
    } finally {
      setSavingId(null)
    }
  }

  const reject = async (id: string) => {
    setSavingId(id)
    setError('')
    try {
      const response = await fetch('/api/admin/members', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, data: { membershipStatus: 'rejected' } })
      })
      const data = await response.json()
      if (!response.ok) {
        setError(data?.error || 'Unable to reject application.')
        return
      }
      setUsers((current) => current.map((user) => user.id === id ? { ...user, membershipStatus: 'rejected' } : user))
    } catch {
      setError('Unable to reject application.')
    } finally {
      setSavingId(null)
    }
  }

  const removeMember = async (id: string) => {
    if (!window.confirm('Remove this member account?')) return
    setSavingId(id)
    setError('')
    try {
      const response = await fetch('/api/admin/members', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) })
      const data = await response.json()
      if (!response.ok) {
        setError(data?.error || 'Unable to remove member.')
        return
      }
      setUsers((current) => current.filter((user) => user.id !== id))
    } catch {
      setError('Unable to remove member right now.')
    } finally {
      setSavingId(null)
    }
  }

  const saveMemberDetails = (updated: {
    id: string
    username: string | null
    registrationNumber: string | null
    yearOfStudy: number | null
    role: string | null
    membershipStatus: string | null
  }) => {
    setUsers((current) => current.map((user) => user.id === updated.id
      ? {
          ...user,
          username: updated.username,
          registrationNumber: updated.registrationNumber,
          yearOfStudy: updated.yearOfStudy,
          role: updated.role,
          membershipStatus: updated.membershipStatus
        }
      : user))
    setEditingMemberId(null)
  }

  const recordAnnualFee = async (user: Member) => {
    setSavingId(user.id)
    setError('')
    try {
      const response = await fetch('/api/admin/members/fee', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId: user.id, status: 'PAID' })
      })
      const data = await response.json()
      if (!response.ok) {
        setError(data?.error || 'Unable to record membership fee.')
        return
      }
      setUsers((current) => current.map((item) => item.id === user.id
        ? { ...item, membershipFeeStatus: 'PAID', paidAt: data.member.paidAt }
        : item))
    } catch {
      setError('Unable to record membership fee.')
    } finally {
      setSavingId(null)
    }
  }

  return (
    <div style={{ background: '#ffffff', border: `1px solid ${C.border}`, borderRadius: 12, overflow: 'hidden', marginTop: 24, boxShadow: '0 14px 36px rgba(18,36,53,0.08)' }}>
      {error ? <div style={{ padding: '14px 18px', color: '#9b2c2c', background: '#fff5f5', borderBottom: `1px solid ${C.border}` }}>{error}</div> : null}
      {canAssignRoles ? (
        <section aria-labelledby="pending-approvals-heading" style={{ padding: 18, borderBottom: `1px solid ${C.border}`, background: '#fbfdff' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
            <h2 id="pending-approvals-heading" style={{ margin: 0, color: C.text, fontSize: 16 }}>Pending approvals</h2>
            <span style={{ borderRadius: 999, padding: '4px 10px', background: 'rgba(46,155,236,0.1)', color: C.gold600, fontSize: 12, fontWeight: 700 }}>
              {users.filter((user) => String(user.membershipStatus || '').toLowerCase() === 'pending').length}
            </span>
          </div>
          {users.filter((user) => String(user.membershipStatus || '').toLowerCase() === 'pending').length === 0 ? (
            <p style={{ margin: 0, color: C.muted, fontSize: 13 }}>There are no new applications waiting for review.</p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 290px), 1fr))', gap: 10 }}>
              {users.filter((user) => String(user.membershipStatus || '').toLowerCase() === 'pending').map((user) => (
                <article key={user.id} style={{ padding: 14, border: `1px solid ${C.border}`, borderRadius: 10, background: '#fff' }}>
                  <strong style={{ color: C.text, fontSize: 14 }}>{user.name || 'Unnamed student'}</strong>
                  <div style={{ marginTop: 8, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px', color: C.muted, fontSize: 12 }}>
                    <span><b style={{ color: C.text }}>Username</b><br />{user.username || '—'}</span>
                    <span><b style={{ color: C.text }}>Registration</b><br />{user.registrationNumber || '—'}</span>
                    <span><b style={{ color: C.text }}>Phone</b><br />{user.phone || '—'}</span>
                    <span><b style={{ color: C.text }}>Email</b><br /><span style={{ overflowWrap: 'anywhere' }}>{user.email}</span></span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                    {canEditMembers ? (
                      <button type="button" onClick={() => setEditingMemberId(user.id)} style={{ flex: 1, border: `1px solid ${C.border}`, borderRadius: 8, padding: '9px 10px', background: '#fff', color: C.text, fontWeight: 700 }}>
                        Edit details
                      </button>
                    ) : null}
                    <button type="button" onClick={() => void approve(user.id)} disabled={savingId === user.id} style={{ flex: 1, border: 0, borderRadius: 8, padding: '9px 10px', background: C.gold600, color: '#fff', fontWeight: 700, cursor: savingId === user.id ? 'wait' : 'pointer' }}>
                      {savingId === user.id ? 'Saving…' : 'Approve'}
                    </button>
                    <button type="button" onClick={() => void reject(user.id)} disabled={savingId === user.id} style={{ border: '1px solid rgba(155,44,44,.3)', borderRadius: 8, padding: '9px 12px', background: '#fff', color: '#9b2c2c', fontWeight: 700, cursor: savingId === user.id ? 'wait' : 'pointer' }}>
                      Reject
                    </button>
                    {canRemoveMembers ? (
                      <button type="button" onClick={() => void removeMember(user.id)} disabled={savingId === user.id} style={{ border: '1px solid rgba(155,44,44,.3)', borderRadius: 8, padding: '9px 12px', background: '#fff', color: '#9b2c2c', fontWeight: 700 }}>
                        Delete
                      </button>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : null}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '14px 18px', borderBottom: `1px solid ${C.border}` }}>
        <div>
          <strong style={{ color: C.text, fontSize: 14 }}>Member accounts</strong>
          <span style={{ marginLeft: 8, color: C.muted, fontSize: 12 }}>({users.length})</span>
        </div>
      </div>
      <div className="admin-table-desktop" style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', minWidth: 1060, borderCollapse: 'collapse', color: C.text }}>
        <thead>
          <tr style={{ background: 'rgba(46,155,236,0.06)' }}>
            <th style={{ textAlign: 'left', padding: '14px 18px', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Full name</th>
            <th style={{ textAlign: 'left', padding: '14px 18px', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Username</th>
            <th style={{ textAlign: 'left', padding: '14px 18px', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Email</th>
            <th style={{ textAlign: 'left', padding: '14px 18px', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>KU reg. no.</th>
            <th style={{ textAlign: 'left', padding: '14px 18px', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Phone</th>
            <th style={{ textAlign: 'left', padding: '14px 18px', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Year</th>
            <th style={{ textAlign: 'left', padding: '14px 18px', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>School</th>
            <th style={{ textAlign: 'left', padding: '14px 18px', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Course</th>
            <th style={{ textAlign: 'left', padding: '14px 18px', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Role</th>
            <th style={{ textAlign: 'left', padding: '14px 18px', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Status</th>
            <th style={{ textAlign: 'left', padding: '14px 18px', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Membership fee</th>
            {canEditMembers || canApproveMembers || canRemoveMembers ? <th style={{ textAlign: 'left', padding: '14px 18px', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Action</th> : null}
          </tr>
        </thead>
        <tbody>
          {users.map((user) => {
            const status = String(user.membershipStatus || '').toLowerCase()
            const isAdministrator = user.role === 'SYSTEM_ADMIN' || user.role === 'ADMIN'
            return (
              <tr key={user.id} data-key={user.id}>
                <td style={{ padding: '14px 18px', borderBottom: '1px solid rgba(18,36,53,0.06)', fontSize: 13.5 }}>{user.name || '—'}</td>
                <td style={{ padding: '14px 18px', borderBottom: '1px solid rgba(18,36,53,0.06)', fontSize: 13.5 }}>{user.username || '—'}</td>
                <td style={{ padding: '14px 18px', borderBottom: '1px solid rgba(18,36,53,0.06)', fontSize: 13.5, color: C.muted }}>{user.email}</td>
                <td style={{ padding: '14px 18px', borderBottom: '1px solid rgba(18,36,53,0.06)', fontSize: 13.5 }}>{user.registrationNumber || '—'}</td>
                <td style={{ padding: '14px 18px', borderBottom: '1px solid rgba(18,36,53,0.06)', fontSize: 13.5 }}>{user.phone || '—'}</td>
                <td style={{ padding: '14px 18px', borderBottom: '1px solid rgba(18,36,53,0.06)', fontSize: 13.5 }}>{user.yearOfStudy || '—'}</td>
                <td style={{ padding: '14px 18px', borderBottom: '1px solid rgba(18,36,53,0.06)', fontSize: 13.5 }}>{user.school || '—'}</td>
                <td style={{ padding: '14px 18px', borderBottom: '1px solid rgba(18,36,53,0.06)', fontSize: 13.5 }}>{user.course || '—'}</td>
                <td style={{ padding: '14px 18px', borderBottom: '1px solid rgba(18,36,53,0.06)', fontSize: 13.5 }}>
                  {ROLE_LABELS[getRoleValue(user.role)]}
                </td>
                <td style={{ padding: '14px 18px', borderBottom: '1px solid rgba(18,36,53,0.06)', fontSize: 13.5 }}>{user.membershipStatus || '—'}</td>
                <td style={{ padding: '14px 18px', borderBottom: '1px solid rgba(18,36,53,0.06)', fontSize: 13.5 }}>
                  {user.membershipFeeStatus === 'PAID'
                    ? <>PAID · KSh 100{user.paidAt ? ` · ${formatCrewDate(user.paidAt)}` : ''}</>
                    : <>{canMarkFees && status === 'approved' && !isAdministrator ? <button type="button" disabled={savingId === user.id} onClick={() => void recordAnnualFee(user)} style={{ border: 'none', borderRadius: 6, padding: '7px 9px', background: C.gold500, color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Mark as paid · KSh 100</button> : 'UNPAID'}</>}
                </td>
                {canEditMembers || canApproveMembers || canRemoveMembers ? <td style={{ padding: '14px 18px', borderBottom: '1px solid rgba(18,36,53,0.06)', fontSize: 13.5, minWidth: 240 }}>
                  {canEditMembers ? <button type="button" onClick={() => setEditingMemberId(user.id)} style={{ border: `1px solid ${C.border}`, borderRadius: 7, padding: '7px 9px', background: '#fff', color: C.text, cursor: 'pointer', fontSize: 11, fontWeight: 700 }}>Edit details</button> : null}
                  {status === 'pending' && canApproveMembers ? (
                    <>
                      <button type="button" disabled={savingId === user.id} onClick={() => void approve(user.id)} style={{ marginLeft: 6, border: 0, borderRadius: 7, padding: '7px 9px', background: C.gold600, color: '#fff', cursor: 'pointer', fontSize: 11, fontWeight: 700 }}>Approve</button>
                      <button type="button" disabled={savingId === user.id} onClick={() => void reject(user.id)} style={{ marginLeft: 6, border: `1px solid ${C.border}`, borderRadius: 7, padding: '7px 9px', background: '#fff', color: '#9b2c2c', cursor: 'pointer', fontSize: 11, fontWeight: 700 }}>Reject</button>
                    </>
                  ) : null}
                  {canRemoveMembers ? <button type="button" onClick={() => void removeMember(user.id)} style={{ marginLeft: 8, border: 'none', background: 'transparent', color: '#9b2c2c', cursor: 'pointer', fontSize: 12 }}>Remove</button> : null}
                </td> : null}
              </tr>
            )
          })}
        </tbody>
      </table>
      </div>
      <div className="admin-table-mobile responsive-card-list">
        {users.map((user) => {
          const status = String(user.membershipStatus || '').toLowerCase()
          const isAdministrator = user.role === 'SYSTEM_ADMIN' || user.role === 'ADMIN'
          const feePaid = user.membershipFeeStatus === 'PAID'
          return (
            <article key={user.id} className="responsive-card">
              <div style={{ fontSize: 15, fontWeight: 700 }}>{user.name || 'Unnamed member'}</div>
              <div style={{ marginTop: 3, color: C.muted, fontSize: 12 }}>{user.username || 'No username'} · {user.email}</div>
              <div className="responsive-card-details">
                <div><span className="responsive-card-label">Status</span><span className="responsive-card-value">{user.membershipStatus || '—'}</span></div>
                <div><span className="responsive-card-label">Crew role</span>
                  <span className="responsive-card-value">{ROLE_LABELS[getRoleValue(user.role)]}</span>
                </div>
                <div><span className="responsive-card-label">Year / KU reg. no.</span><span className="responsive-card-value">{user.yearOfStudy || '—'} · {user.registrationNumber || '—'}</span></div>
                <div><span className="responsive-card-label">Phone</span><span className="responsive-card-value">{user.phone || '—'}</span></div>
                <div><span className="responsive-card-label">School / course</span><span className="responsive-card-value">{[user.school, user.course].filter(Boolean).join(' · ') || '—'}</span></div>
                <div><span className="responsive-card-label">Membership fee</span>
                  {feePaid ? <span className="responsive-card-value">PAID · KSh 100</span> : canMarkFees && status === 'approved' && !isAdministrator ? <button type="button" disabled={savingId === user.id} onClick={() => void recordAnnualFee(user)} style={{ border: 'none', borderRadius: 6, padding: '7px 9px', background: C.gold500, color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Mark as paid · KSh 100</button> : <span className="responsive-card-value">UNPAID</span>}
                </div>
              </div>
              <div className="responsive-card-actions">
                {canEditMembers ? <button type="button" onClick={() => setEditingMemberId(user.id)} style={{ border: `1px solid ${C.border}`, borderRadius: 8, padding: 9, background: '#fff', color: C.text, fontWeight: 700 }}>Edit details</button> : null}
                {status === 'pending' && canApproveMembers ? (
                  <>
                    <button type="button" disabled={savingId === user.id} onClick={() => void approve(user.id)} style={{ border: 0, borderRadius: 8, padding: 9, background: C.gold600, color: '#fff', fontWeight: 700 }}>Approve</button>
                    <button type="button" disabled={savingId === user.id} onClick={() => void reject(user.id)} style={{ border: `1px solid ${C.border}`, borderRadius: 8, padding: 9, background: '#fff', color: '#9b2c2c', fontWeight: 700 }}>Reject</button>
                  </>
                ) : null}
                {canRemoveMembers ? <button type="button" onClick={() => void removeMember(user.id)} style={{ border: '1px solid rgba(155,44,44,.25)', borderRadius: 8, background: '#fff', color: '#9b2c2c' }}>Remove member</button> : null}
              </div>
            </article>
          )
        })}
        {users.length === 0 ? <p style={{ margin: 4, color: C.muted, fontSize: 13 }}>No member accounts to show.</p> : null}
      </div>
      {editingMemberId ? (() => {
        const member = users.find((user) => user.id === editingMemberId)
        return member ? <EditMemberDialog key={member.id} member={member} onClose={() => setEditingMemberId(null)} onSaved={saveMemberDetails} /> : null
      })() : null}
    </div>
  )
}
