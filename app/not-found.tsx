import type { Metadata } from 'next'
import { theme } from '@/lib/theme'

export const metadata: Metadata = {
  title: 'Page not found · Panthera Rover Crew'
}

const C = theme

export default function NotFound() {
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
        aria-labelledby="not-found-title"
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
        <p style={{ margin: '0 0 8px', color: C.gold500, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
          Panthera Rover Crew
        </p>
        <h1
          id="not-found-title"
          style={{
            margin: '8px 0',
            color: C.text,
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(28px, 8vw, 34px)',
            lineHeight: 1.12,
            fontWeight: 500
          }}
        >
          Page not found
        </h1>
        <p style={{ margin: '0 0 22px', color: C.muted, fontSize: 14, lineHeight: 1.6 }}>
          This page doesn&apos;t exist or may have moved.
        </p>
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
      </section>
    </main>
  )
}
