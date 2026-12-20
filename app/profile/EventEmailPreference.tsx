'use client'

import { useEffect, useState } from 'react'
import { theme } from '@/lib/theme'

const C = theme

export default function EventEmailPreference() {
  const [optOut, setOptOut] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    fetch('/api/notifications/preferences')
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data?.error || 'Unable to load email preferences.')
        if (active) setOptOut(!!data.emailEventOptOut)
      })
      .catch((error) => {
        if (active) setMessage(error instanceof Error ? error.message : 'Unable to load email preferences.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const save = async (nextOptOut: boolean) => {
    setSaving(true)
    setMessage('')
    try {
      const response = await fetch('/api/notifications/preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailEventOptOut: nextOptOut })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data?.error || 'Unable to save email preferences.')
      setOptOut(data.emailEventOptOut)
      setMessage('Preference saved.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to save email preferences.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section style={{ marginTop: 22, padding: 16, background: '#fff', border: `1px solid ${C.border}`, borderRadius: 12 }}>
      <h2 style={{ margin: 0, fontSize: 15, fontWeight: 650 }}>Event email updates</h2>
      <p style={{ margin: '6px 0 12px', color: C.muted, fontSize: 12.5, lineHeight: 1.5 }}>In-app notifications remain on. You can opt out of event emails sent to your KU address.</p>
      <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 13 }}>
        <input type="checkbox" checked={!optOut} disabled={loading || saving} onChange={(event) => void save(!event.target.checked)} />
        Email me about new crew events
      </label>
      {message ? <p role="status" style={{ margin: '8px 0 0', color: C.muted, fontSize: 11.5 }}>{message}</p> : null}
    </section>
  )
}
