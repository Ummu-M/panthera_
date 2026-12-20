import type { Metadata } from 'next'
import { getServerSession } from 'next-auth/next'
import { redirect } from 'next/navigation'
import { theme } from '@/lib/theme'
import { authOptions } from '@/app/lib/auth'

export const metadata: Metadata = {
  title: 'Access denied · Panthera Rover Crew'
}

const C = theme

function safeCallbackUrl(value: unknown) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return '/'
  }
  return value
}

export default async function AccessDenied({
  searchParams
}: {
  searchParams?: Promise<{ callbackUrl?: string | string[] }>
}) {
  const session = await getServerSession(authOptions as any)
  const resolvedSearchParams = searchParams ? await searchParams : {}
  const rawCallbackUrl = resolvedSearchParams.callbackUrl
  const callbackUrl = safeCallbackUrl(Array.isArray(rawCallbackUrl) ? rawCallbackUrl[0] : rawCallbackUrl)

  if (!session) {
    redirect(`/?callbackUrl=${encodeURIComponent(callbackUrl)}&view=signin`)
  }

  const signOutUrl = `/api/auth/signout?callbackUrl=${encodeURIComponent(`/?callbackUrl=${encodeURIComponent(callbackUrl)}&view=signin`)}`

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background: `radial-gradient(circle at top, rgba(46,155,236,0.12), transparent 25%), linear-gradient(180deg, ${C.forest950} 0%, ${C.forest900} 100%)`,
        padding: '24px 16px',
        fontFamily: 'var(--font-body)'
      }}
    >
      <section
        aria-labelledby="access-denied-title"
        style={{
          width: 'min(100%, 440px)',
          background: '#fff',
          border: `1px solid ${C.border}`,
          borderRadius: 16,
          padding: '32px 24px',
          textAlign: 'center',
          boxShadow: '0 20px 60px rgba(18,36,53,0.12)'
        }}
      >
        <img
          src="/pantheralogo.png"
          width={84}
          height={84}
          alt="Panthera Rover Crew crest"
          style={{
            display: 'block',
            width: 84,
            height: 84,
            margin: '0 auto 14px',
            border: `2px solid ${C.gold500}`,
            borderRadius: '50%',
            objectFit: 'cover'
          }}
        />
        <p
          style={{
            margin: '0 0 8px',
            color: C.gold500,
            fontSize: 10.5,
            fontWeight: 700,
            letterSpacing: '0.12em',
            textTransform: 'uppercase'
          }}
        >
          Panthera Rover Crew
        </p>
        <h1
          id="access-denied-title"
          style={{
            margin: '8px 0',
            color: C.text,
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(28px, 8vw, 34px)',
            lineHeight: 1.12,
            fontWeight: 500
          }}
        >
          You don&apos;t have access to this page
        </h1>
        <p style={{ margin: '0 0 22px', color: C.muted, fontSize: 14, lineHeight: 1.6 }}>
          This page is available to certain officers only.
        </p>

        <div style={{ display: 'grid', gap: 10 }}>
          <a
            href="/dashboard"
            style={{
              display: 'flex',
              minHeight: 48,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 10,
              background: `linear-gradient(135deg, ${C.gold500}, ${C.gold600})`,
              color: '#fff',
              textDecoration: 'none',
              fontSize: 14,
              fontWeight: 700
            }}
          >
            Back to dashboard
          </a>
          <a
            href={signOutUrl}
            style={{
              display: 'flex',
              minHeight: 48,
              alignItems: 'center',
              justifyContent: 'center',
              border: `1px solid ${C.border}`,
              borderRadius: 10,
              background: '#f7fbfe',
              color: C.text,
              textDecoration: 'none',
              fontSize: 14,
              fontWeight: 600
            }}
          >
            Sign in with a different account
          </a>
        </div>
        <p style={{ margin: '18px 0 0', color: C.muted, fontSize: 12.5, lineHeight: 1.5 }}>
          Think this is a mistake? Contact the Secretary.
        </p>
      </section>
    </main>
  )
}
