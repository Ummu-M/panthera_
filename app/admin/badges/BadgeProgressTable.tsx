'use client'

import { FormEvent, useState } from 'react'
import { theme } from '@/lib/theme'
import { badgeProgressLabel } from '@/lib/badge-progress'
import { formatCrewDate } from '@/lib/admin-formatters'

const C = theme

type BadgeProgressRecord = {
  id: string
  userId: string
  badgeName: string
  category: string
  reportUrl: string | null
  reportName: string | null
  status: string
  progressStatus: string
  updatedAt: string
  memberName: string
  memberEmail: string
}

type BadgeMember = { id: string; name: string | null; email: string }

export default function BadgeProgressTable({
  initialRecords,
  members,
  canManage
}: {
  initialRecords: BadgeProgressRecord[]
  members: BadgeMember[]
  canManage: boolean
}) {
  const [records, setRecords] = useState(initialRecords)
  const [memberId, setMemberId] = useState(members[0]?.id || '')
  const [badgeName, setBadgeName] = useState('')
  const [category, setCategory] = useState('')
  const [progressStatus, setProgressStatus] = useState('IN_PROGRESS')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const saveProgress = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setMessage('')
    try {
      const response = await fetch('/api/badges', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: memberId, badgeName, category, progressStatus })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data?.error || 'Unable to save badge progress.')
      const member = members.find((item) => item.id === memberId)
      const updatedRecord: BadgeProgressRecord = {
        ...data,
        updatedAt: data.updatedAt,
        memberName: member?.name || 'Unknown member',
        memberEmail: member?.email || '—'
      }
      setRecords((current) => [
        updatedRecord,
        ...current.filter((record) => !(record.userId === data.userId && record.badgeName === data.badgeName))
      ])
      setMessage('Badge progress saved.')
      setBadgeName('')
      setCategory('')
      setProgressStatus('IN_PROGRESS')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to save badge progress.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section style={{ background: '#fff', border: `1px solid ${C.border}`, borderRadius: 12, marginTop: 24, overflow: 'hidden' }}>
      {canManage ? (
        <form onSubmit={saveProgress} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, padding: 16, borderBottom: `1px solid ${C.border}` }}>
          <select aria-label="Member" value={memberId} onChange={(event) => setMemberId(event.target.value)} required>
            {members.map((member) => <option key={member.id} value={member.id}>{member.name || member.email}</option>)}
          </select>
          <input aria-label="Badge name" placeholder="Badge name" maxLength={120} value={badgeName} onChange={(event) => setBadgeName(event.target.value)} required />
          <input aria-label="Badge category" placeholder="Category" maxLength={80} value={category} onChange={(event) => setCategory(event.target.value)} required />
          <select aria-label="Progress" value={progressStatus} onChange={(event) => setProgressStatus(event.target.value)}>
            <option value="NOT_STARTED">Not started</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="COMPLETED">Completed</option>
          </select>
          <button type="submit" disabled={saving || !memberId} style={{ border: 0, borderRadius: 8, padding: '10px 14px', background: saving ? C.muted : C.gold500, color: '#fff', fontWeight: 700 }}>
            {saving ? 'Saving…' : 'Save badge progress'}
          </button>
          {message ? <p role="status" style={{ gridColumn: '1 / -1', margin: 0, color: C.muted, fontSize: 13 }}>{message}</p> : null}
        </form>
      ) : null}
      <div className="admin-table-desktop" style={{ overflowX: 'auto' }}>
        <table style={{ borderCollapse: 'collapse', color: C.text, minWidth: 850, width: '100%' }}>
          <thead>
            <tr style={{ background: 'rgba(46,155,236,.06)' }}>
              {['Member', 'Badge', 'Category', 'Progress', 'Evidence', 'Last updated'].map((heading) => (
                <th key={heading} scope="col" style={{ padding: 14, textAlign: 'left' }}>{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {records.map((record) => (
              <tr key={record.id}>
                <td style={{ padding: 14 }}>
                  {record.memberName}
                  <div style={{ color: C.muted, fontSize: 12 }}>{record.memberEmail}</div>
                </td>
                <td style={{ padding: 14 }}>{record.badgeName}</td>
                <td style={{ padding: 14 }}>{record.category}</td>
                <td style={{ padding: 14 }}>{badgeProgressLabel(record.progressStatus, record.status)}</td>
                <td style={{ padding: 14 }}>
                  {record.reportUrl
                    ? <a href={record.reportUrl} download={record.reportName || 'badge-evidence'} target="_blank" rel="noreferrer" style={{ color: C.gold600 }}>{record.reportName || 'Open evidence'}</a>
                    : 'No evidence attached'}
                </td>
                <td style={{ padding: 14 }}>{formatCrewDate(record.updatedAt)}</td>
              </tr>
            ))}
            {records.length === 0 ? (
              <tr><td colSpan={6} style={{ color: C.muted, padding: 18 }}>No badge progress has been recorded yet.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <div className="admin-table-mobile responsive-card-list">
        {records.map((record) => (
          <article key={record.id} className="responsive-card">
            <div style={{ fontSize: 14, fontWeight: 700 }}>{record.badgeName}</div>
            <div style={{ color: C.muted, fontSize: 12, marginTop: 4 }}>{record.memberName} · {record.memberEmail}</div>
            <div className="responsive-card-details">
              <div><span className="responsive-card-label">Category</span><span className="responsive-card-value">{record.category}</span></div>
              <div><span className="responsive-card-label">Progress</span><span className="responsive-card-value">{badgeProgressLabel(record.progressStatus, record.status)}</span></div>
              <div><span className="responsive-card-label">Last updated</span><span className="responsive-card-value">{formatCrewDate(record.updatedAt)}</span></div>
            </div>
            {record.reportUrl
              ? <a href={record.reportUrl} download={record.reportName || 'badge-evidence'} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, color: C.gold600, fontSize: 13, fontWeight: 600 }}>{record.reportName || 'Open evidence'}</a>
              : <div style={{ color: C.muted, fontSize: 12, marginTop: 10 }}>No evidence attached</div>}
          </article>
        ))}
        {records.length === 0 ? <p style={{ color: C.muted, fontSize: 13, margin: 4 }}>No badge progress has been recorded yet.</p> : null}
      </div>
    </section>
  )
}
