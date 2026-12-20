'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { BadgeCheck, CalendarDays, ChevronRight, Mail, Minus, Phone, School, UserRound } from 'lucide-react'
import { theme } from '@/lib/theme'
import { badgeProgressLabel } from '@/lib/badge-progress'
import { formatCrewDate } from '@/lib/admin-formatters'

const C = theme

type MemberTag = { id: string; name: string; badgeCount: number; membershipFeeStatus: 'PAID' | 'UNPAID'; membershipStatus: string }

type MemberDetails = {
  name: string | null
  username: string | null
  email: string
  phone: string | null
  registrationNumber: string | null
  school: string | null
  course: string | null
  yearOfStudy: number | null
  membershipStatus: string | null
  membershipFeeStatus: 'PAID' | 'UNPAID'
  paidAt: string | null
  feeMarkedBy: { name: string | null; email: string } | null
  dateJoined: string | null
  createdAt: string
  role: { label: string; name: string } | null
}

type UploadedBadge = {
  id: string
  badgeName: string
  category: string
  reportName: string | null
  reportUrl: string | null
  status: string
  progressStatus: string
  updatedAt: string
}

type MemberResponse = { member: MemberDetails; badges: UploadedBadge[] }

function Detail({ icon: Icon, label, value }: { icon: typeof UserRound; label: string; value: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '11px 0', borderBottom: `1px solid ${C.border}` }}>
      <Icon size={15} color={C.gold600} style={{ marginTop: 2, flexShrink: 0 }} />
      <div>
        <div style={{ color: C.muted, fontSize: 11, textTransform: 'uppercase', letterSpacing: '.08em' }}>{label}</div>
        <div style={{ marginTop: 3, fontSize: 13.5 }}>{value}</div>
      </div>
    </div>
  )
}

export default function CrewMemberDirectory({
  members,
  canManageAccounts,
  canViewBadges,
  canMarkFees,
  canMarkUnpaid
}: {
  members: MemberTag[]
  canManageAccounts: boolean
  canViewBadges: boolean
  canMarkFees: boolean
  canMarkUnpaid: boolean
}) {
  const [memberTags, setMemberTags] = useState(members)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [details, setDetails] = useState<MemberResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [feeSaving, setFeeSaving] = useState(false)
  const [feeError, setFeeError] = useState('')

  useEffect(() => {
    if (!selectedId) return

    const controller = new AbortController()
    setDetails(null)
    setError('')
    setLoading(true)

    const loadDetails = async () => {
      try {
        const response = await fetch(`/api/leadership/members?memberId=${encodeURIComponent(selectedId)}`, { signal: controller.signal })
        const data = await response.json()
        if (!response.ok) throw new Error(data?.error || 'Unable to load member details.')
        setDetails(data)
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(requestError instanceof Error ? requestError.message : 'Unable to load member details.')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadDetails()
    return () => controller.abort()
  }, [selectedId])

  const selectedMember = memberTags.find((member) => member.id === selectedId)
  const updateFeeStatus = async (status: 'PAID' | 'UNPAID') => {
    if (!selectedId) return
    setFeeSaving(true)
    setFeeError('')
    try {
      const response = await fetch('/api/admin/members/fee', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId: selectedId, status })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data?.error || 'Unable to update membership fee status.')
      setDetails((current) => current ? {
        ...current,
        member: { ...current.member, ...data.member }
      } : current)
      setMemberTags((current) => current.map((item) => item.id === selectedId ? { ...item, membershipFeeStatus: data.member.membershipFeeStatus } : item))
    } catch (requestError) {
      setFeeError(requestError instanceof Error ? requestError.message : 'Unable to update membership fee status.')
    } finally {
      setFeeSaving(false)
    }
  }
  const member = details?.member
  const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')

  return (
    <main style={{ minHeight: '100vh', background: `linear-gradient(180deg, ${C.forest950} 0%, ${C.forest900} 100%)`, color: C.text, padding: '32px 24px', fontFamily: 'var(--font-body)' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <header style={{ paddingBottom: 20, borderBottom: `1px solid ${C.border}` }}>
          <div style={{ letterSpacing: '.16em', fontSize: 10.5, color: C.gold500, textTransform: 'uppercase', fontWeight: 600 }}>Kenyatta University Panthera Rover Crew</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
            <h1 style={{ margin: '4px 0 0', fontSize: 27, fontFamily: 'var(--font-display)', fontWeight: 500 }}>Members</h1>
            {canManageAccounts ? <Link href="/admin/users" style={{ color: C.gold600, fontSize: 12.5, fontWeight: 600, textDecoration: 'none' }}>Manage accounts</Link> : null}
          </div>
          <p style={{ margin: '6px 0 0', color: C.muted, fontSize: 13 }}>{canViewBadges ? 'Select a member to view their details and badge progress.' : 'Select a member to view their crew details.'}</p>
        </header>

        <section className="member-directory-panel" aria-label="Crew members and applications" style={{ marginTop: 24, background: '#fff', border: `1px solid ${C.border}`, borderRadius: 12, padding: 20 }}>
          <h2 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 600 }}>Members and applications <span style={{ color: C.muted, fontWeight: 400 }}>({members.length})</span></h2>
          {memberTags.length ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))', gap: 12 }}>
            {memberTags.map((item) => {
                const active = selectedId === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    aria-label={`View ${item.name}${canViewBadges ? `, ${item.badgeCount} badge progress records` : ''}`}
                    onClick={() => setSelectedId(active ? null : item.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      width: '100%',
                      minHeight: 82,
                      border: `1px solid ${active ? C.gold600 : C.border}`,
                      borderRadius: 12,
                      padding: '13px 15px',
                      background: active ? 'rgba(40,127,186,0.08)' : '#fff',
                      color: C.text,
                      cursor: 'pointer',
                      textAlign: 'left',
                      boxShadow: active ? '0 5px 16px rgba(18,36,53,0.08)' : '0 2px 8px rgba(18,36,53,0.04)',
                      transition: 'border-color 140ms ease, box-shadow 140ms ease, transform 140ms ease'
                    }}
                  >
                    <span aria-hidden="true" style={{
                      width: 44,
                      height: 44,
                      flexShrink: 0,
                      display: 'grid',
                      placeItems: 'center',
                      clipPath: 'polygon(50% 0%, 100% 20%, 100% 66%, 50% 100%, 0% 66%, 0% 20%)',
                      background: active ? C.gold500 : 'rgba(40,127,186,0.12)',
                      color: active ? '#fff' : C.gold600,
                      fontSize: 13,
                      fontWeight: 700
                    }}>{initials(item.name)}</span>
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13.5, fontWeight: 650 }}>{item.name}</span>
                      {canViewBadges ? <span style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 6, color: C.muted, fontSize: 11.5 }}>
                        <BadgeCheck size={13} color={C.gold600} />
                        {item.badgeCount} badge record{item.badgeCount === 1 ? '' : 's'}
                      </span> : null}
                      <span style={{ display: 'block', marginTop: 4, color: item.membershipFeeStatus === 'PAID' ? '#26734d' : C.muted, fontSize: 11 }}>
                        Membership fee: {item.membershipFeeStatus}
                      </span>
                      {item.membershipStatus !== 'approved' ? <span style={{ display: 'inline-block', marginTop: 5, borderRadius: 999, padding: '3px 7px', background: 'rgba(40,127,186,0.1)', color: C.gold600, fontSize: 10, textTransform: 'capitalize' }}>{item.membershipStatus}</span> : null}
                    </span>
                    <span aria-hidden="true" style={{ color: C.gold600, display: 'flex' }}>{active ? <Minus size={17} /> : <ChevronRight size={17} />}</span>
                  </button>
                )
              })}
            </div>
          ) : <p style={{ margin: 0, color: C.muted, fontSize: 13 }}>No approved members yet.</p>}
        </section>

        {selectedId && (
          <section aria-live="polite" style={{ marginTop: 18, background: '#fff', border: `1px solid ${C.border}`, borderRadius: 12, padding: 20 }}>
            {loading ? <p style={{ margin: 0, color: C.muted }}>Loading {selectedMember?.name || 'member'}…</p> : null}
            {error ? <p role="alert" style={{ margin: 0, color: '#9b2c2c' }}>{error}</p> : null}
            {member ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, borderBottom: `1px solid ${C.border}`, paddingBottom: 14 }}>
                  <UserRound size={20} color={C.gold600} />
                  <div>
                    <h2 style={{ margin: 0, fontSize: 20, fontFamily: 'var(--font-display)', fontWeight: 500 }}>{member.name || 'Unnamed member'}</h2>
                    <div style={{ marginTop: 3, color: C.muted, fontSize: 12 }}>{member.role?.label || member.role?.name || 'Member'}</div>
                  </div>
                </div>

                <div className="responsive-split-even" style={{ display: 'grid', gridTemplateColumns: canViewBadges ? '1fr 1fr' : '1fr', gap: 28, marginTop: 12 }}>
                  <div>
                    <h3 style={{ margin: '4px 0', fontSize: 14 }}>Member details</h3>
                    <Detail icon={UserRound} label="Username" value={member.username || 'Not set'} />
                    <Detail icon={Mail} label="Email" value={member.email} />
                    <Detail icon={Phone} label="Phone" value={member.phone || 'Not provided'} />
                    <Detail icon={School} label="School / course" value={[member.school, member.course].filter(Boolean).join(' · ') || 'Not provided'} />
                    <Detail icon={School} label="Year of study" value={member.yearOfStudy ? String(member.yearOfStudy) : 'Not provided'} />
                    <Detail icon={UserRound} label="Registration number" value={member.registrationNumber || 'Not provided'} />
                    <Detail icon={CalendarDays} label="Joined" value={formatCrewDate(member.dateJoined || member.createdAt)} />
                    <Detail icon={BadgeCheck} label="Membership fee" value={member.membershipFeeStatus === 'PAID' ? `PAID · KSh 100${member.paidAt ? ` · ${formatCrewDate(member.paidAt)}` : ''}${member.feeMarkedBy?.email ? ` · by ${member.feeMarkedBy.email}` : ''}` : 'UNPAID · KSh 100'} />
                    {feeError ? <p role="alert" style={{ color: '#9b2c2c', fontSize: 12 }}>{feeError}</p> : null}
                    {canMarkFees && member.membershipFeeStatus !== 'PAID' ? (
                      <button type="button" disabled={feeSaving} onClick={() => void updateFeeStatus('PAID')} style={{ marginTop: 12, border: 0, borderRadius: 8, padding: '10px 14px', background: feeSaving ? C.muted : C.gold500, color: '#fff', fontWeight: 700 }}>
                        {feeSaving ? 'Saving…' : 'Mark as paid · KSh 100'}
                      </button>
                    ) : null}
                    {canMarkUnpaid && member.membershipFeeStatus === 'PAID' ? (
                      <button type="button" disabled={feeSaving} onClick={() => void updateFeeStatus('UNPAID')} style={{ marginTop: 12, border: `1px solid ${C.border}`, borderRadius: 8, padding: '10px 14px', background: '#fff', color: C.text, fontWeight: 600 }}>
                        {feeSaving ? 'Saving…' : 'Mark as unpaid'}
                      </button>
                    ) : null}
                  </div>

                  {canViewBadges ? <div>
                    <h3 style={{ margin: '4px 0', fontSize: 14, display: 'flex', alignItems: 'center', gap: 7 }}>
                      <BadgeCheck size={16} color={C.gold600} /> Badge progress ({details.badges.length})
                    </h3>
                    {details.badges.length ? details.badges.map((badge) => (
                      <article key={badge.id} style={{ padding: '12px 0', borderBottom: `1px solid ${C.border}` }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                          <div>
                            <div style={{ fontSize: 13.5, fontWeight: 600 }}>{badge.badgeName}</div>
                            <div style={{ marginTop: 3, color: C.muted, fontSize: 11.5 }}>{badge.category} · Updated {formatCrewDate(badge.updatedAt)}</div>
                          </div>
                          <span style={{ border: `1px solid ${C.border}`, borderRadius: 999, padding: '3px 8px', color: C.muted, fontSize: 10, whiteSpace: 'nowrap' }}>{badgeProgressLabel(badge.progressStatus, badge.status)}</span>
                        </div>
                        {badge.reportUrl ? <a href={badge.reportUrl} download={badge.reportName || 'badge-evidence'} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', minHeight: 44, alignItems: 'center', marginTop: 4, color: C.gold600, fontSize: 12 }}>{badge.reportName || 'Open evidence'}</a> : <div style={{ marginTop: 8, color: C.muted, fontSize: 12 }}>No evidence attached</div>}
                      </article>
                    )) : <p style={{ color: C.muted, fontSize: 13 }}>No badge progress recorded yet.</p>}
                  </div> : null}
                </div>
              </>
            ) : null}
          </section>
        )}
      </div>
    </main>
  )
}
