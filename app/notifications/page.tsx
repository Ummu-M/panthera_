'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Bell, CalendarDays, CheckCheck, Inbox, Send, X } from 'lucide-react'
import { theme } from '@/lib/theme'
import { canSendNotifications } from '@/lib/permissions'
import NotificationComposer from '@/app/admin/notifications/NotificationComposer'

const C = theme

type MemberNotification = {
  id: string
  eventId: string | null
  title: string
  body: string
  url: string | null
  readAt: string | null
  createdAt: string
}

type SentNotification = {
  title: string
  body: string
  url: string | null
  createdAt: string
  recipientCount: number
}

type NotificationTab = 'inbox' | 'sent'

export default function NotificationsPage() {
  const router = useRouter()
  const { data: session } = useSession()
  const canSend = canSendNotifications((session as any)?.user?.role)
  const [activeTab, setActiveTab] = useState<NotificationTab>('inbox')
  const [notifications, setNotifications] = useState<MemberNotification[]>([])
  const [sentNotifications, setSentNotifications] = useState<SentNotification[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showComposer, setShowComposer] = useState(false)
  const [sentRefreshKey, setSentRefreshKey] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')

    const loadNotifications = async () => {
      try {
        const view = activeTab === 'sent' ? '?view=sent' : ''
        const response = await fetch(`/api/notifications${view}`)
        const data = await response.json()
        if (!response.ok) throw new Error(data?.error || 'Unable to load notifications.')

        if (!active) return
        if (activeTab === 'sent') {
          setSentNotifications(Array.isArray(data.sentNotifications) ? data.sentNotifications : [])
        } else {
          setNotifications(Array.isArray(data.notifications) ? data.notifications : [])
          window.dispatchEvent(new CustomEvent('panthera-notifications-updated'))
        }
      } catch (requestError) {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : 'Unable to load notifications.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadNotifications()
    return () => { active = false }
  }, [activeTab, sentRefreshKey])

  const markRead = async (id?: string) => {
    setSaving(true)
    setError('')
    try {
      const response = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(id ? { id } : { markAllRead: true })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data?.error || 'Unable to update notifications.')
      const readAt = new Date().toISOString()
      setNotifications((current) => current.map((item) => (!id || item.id === id) ? { ...item, readAt } : item))
      window.dispatchEvent(new CustomEvent('panthera-notifications-updated'))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to update notifications.')
    } finally {
      setSaving(false)
    }
  }

  const unreadCount = notifications.filter((item) => !item.readAt).length
  const actionsStyle = { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' as const }
  const actionButtonStyle = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 40, border: `1px solid ${C.border}`, borderRadius: 9, background: '#fff', color: C.text, padding: '8px 12px', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }

  return (
    <main style={{ minHeight: '100vh', background: `linear-gradient(180deg, ${C.forest950} 0%, ${C.forest900} 100%)`, color: C.text, padding: '32px 24px' }}>
      <div style={{ maxWidth: 850, margin: '0 auto' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, paddingBottom: 18, borderBottom: `1px solid ${C.border}` }}>
          <div>
            <div style={{ color: C.gold500, fontSize: 11, fontWeight: 700, letterSpacing: '.12em', textTransform: 'uppercase' }}>Panthera Rover Crew</div>
            <h1 style={{ margin: '5px 0 0', fontSize: 28, fontFamily: 'var(--font-display)', fontWeight: 500 }}>Notifications</h1>
            <p style={{ margin: '6px 0 0', color: C.muted, fontSize: 13 }}>{unreadCount} unread</p>
          </div>
          <div style={actionsStyle}>
            {activeTab === 'inbox' && unreadCount > 0 ? (
              <button type="button" disabled={saving} onClick={() => void markRead()} style={{ ...actionButtonStyle, cursor: saving ? 'wait' : 'pointer' }}>
                <CheckCheck size={16} />Mark all read
              </button>
            ) : null}
            {canSend ? (
              <button type="button" aria-expanded={showComposer} onClick={() => setShowComposer((visible) => !visible)} style={{ ...actionButtonStyle, border: 0, background: C.gold600, color: '#fff' }}>
                {showComposer ? <X size={16} /> : <Send size={16} />}
                {showComposer ? 'Close' : 'Send Message'}
              </button>
            ) : null}
          </div>
        </header>

        {showComposer && canSend ? (
          <section aria-label="Compose announcement" style={{ marginTop: 18 }}>
            <NotificationComposer onSent={() => {
              setShowComposer(false)
              setActiveTab('sent')
              setSentRefreshKey((key) => key + 1)
            }} />
          </section>
        ) : null}

        <div role="tablist" aria-label="Notification folders" style={{ display: 'flex', gap: 8, marginTop: 22, borderBottom: `1px solid ${C.border}` }}>
          <button type="button" role="tab" aria-selected={activeTab === 'inbox'} onClick={() => setActiveTab('inbox')} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, border: 0, borderBottom: `2px solid ${activeTab === 'inbox' ? C.gold500 : 'transparent'}`, background: 'transparent', color: activeTab === 'inbox' ? C.text : C.muted, padding: '10px 12px', fontWeight: activeTab === 'inbox' ? 700 : 500, cursor: 'pointer' }}>
            <Inbox size={16} aria-hidden="true" />Inbox
            {unreadCount > 0 ? <span style={{ borderRadius: 999, padding: '2px 7px', background: C.danger, color: '#fff', fontSize: 10 }}>{unreadCount > 99 ? '99+' : unreadCount}</span> : null}
          </button>
          {canSend ? (
            <button type="button" role="tab" aria-selected={activeTab === 'sent'} onClick={() => setActiveTab('sent')} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, border: 0, borderBottom: `2px solid ${activeTab === 'sent' ? C.gold500 : 'transparent'}`, background: 'transparent', color: activeTab === 'sent' ? C.text : C.muted, padding: '10px 12px', fontWeight: activeTab === 'sent' ? 700 : 500, cursor: 'pointer' }}>
              <Send size={15} aria-hidden="true" />Sent
            </button>
          ) : null}
        </div>

        {error ? <p role="alert" style={{ color: C.danger }}>{error}</p> : null}
        {activeTab === 'inbox' ? (
          <section role="tabpanel" aria-label="Inbox" style={{ display: 'grid', gap: 10, marginTop: 20 }}>
            {loading ? <p style={{ color: C.muted }}>Loading notifications…</p> : null}
            {!loading && notifications.length === 0 ? (
              <div style={{ background: '#fff', border: `1px solid ${C.border}`, borderRadius: 12, padding: 22, color: C.muted }}>You’re all caught up. New crew updates will appear here.</div>
            ) : null}
            {notifications.map((item) => (
              <article key={item.id} style={{ background: '#fff', border: `1px solid ${item.readAt ? C.border : C.gold500}`, borderRadius: 12, padding: 18 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                  <Bell size={18} color={item.readAt ? C.muted : C.gold600} aria-hidden="true" />
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                      <h2 style={{ margin: 0, fontSize: 15, fontWeight: 650 }}>{item.title}</h2>
                      <time style={{ color: C.muted, fontSize: 11, whiteSpace: 'nowrap' }}>{new Date(item.createdAt).toLocaleDateString('en-KE')}</time>
                    </div>
                    <p style={{ margin: '8px 0 0', color: C.muted, fontSize: 13, lineHeight: 1.6 }}>{item.body}</p>
                    <div style={{ display: 'flex', gap: 14, marginTop: 10 }}>
                      <button type="button" onClick={() => router.push(item.url || '/dashboard?tab=events')} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, border: 0, padding: 0, background: 'none', color: C.gold600, fontSize: 12, cursor: 'pointer' }}>
                        <CalendarDays size={14} />{item.eventId ? 'View events' : 'Open'}
                      </button>
                      {!item.readAt ? <button type="button" disabled={saving} onClick={() => void markRead(item.id)} style={{ border: 0, padding: 0, background: 'none', color: C.muted, fontSize: 12, cursor: 'pointer' }}>Mark read</button> : null}
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </section>
        ) : (
          <section role="tabpanel" aria-label="Sent messages" style={{ display: 'grid', gap: 10, marginTop: 20 }}>
            {loading ? <p style={{ color: C.muted }}>Loading sent messages…</p> : null}
            {!loading && sentNotifications.length === 0 ? (
              <div style={{ background: '#fff', border: `1px solid ${C.border}`, borderRadius: 12, padding: 22, color: C.muted }}>No sent announcements yet.</div>
            ) : null}
            {sentNotifications.map((item, index) => (
              <article key={`${item.createdAt}-${index}`} style={{ background: '#fff', border: `1px solid ${C.border}`, borderRadius: 12, padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                  <h2 style={{ margin: 0, fontSize: 15, fontWeight: 650 }}>{item.title}</h2>
                  <time style={{ color: C.muted, fontSize: 11, whiteSpace: 'nowrap' }}>{new Date(item.createdAt).toLocaleString('en-KE')}</time>
                </div>
                <p style={{ margin: '8px 0', color: C.muted, fontSize: 13, lineHeight: 1.6 }}>{item.body}</p>
                <p style={{ margin: 0, color: C.muted, fontSize: 11.5 }}>Sent to {item.recipientCount} member{item.recipientCount === 1 ? '' : 's'}</p>
              </article>
            ))}
          </section>
        )}
      </div>
    </main>
  )
}
