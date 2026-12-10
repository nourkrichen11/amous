'use client'

import { useSyncExternalStore } from 'react'

import type { OpeningHoursRule } from '@/config/store'
import { getOpenStatus } from '@/features/store/hours'

type StoreOpenStatusProps = {
  rules: OpeningHoursRule[]
  timeZone: string
  /** `dark` for the footer, `light` on white backgrounds (contact page). */
  tone?: 'dark' | 'light'
}

// Re-evaluate once a minute; the server snapshot is null so nothing is rendered
// (and nothing can be stale) in cached HTML.
function subscribe(onChange: () => void) {
  const timer = window.setInterval(onChange, 60_000)
  return () => window.clearInterval(timer)
}

const getMinute = () => Math.floor(Date.now() / 60_000)
const getServerMinute = () => null

export function StoreOpenStatus({ rules, timeZone, tone = 'dark' }: StoreOpenStatusProps) {
  const minute = useSyncExternalStore(subscribe, getMinute, getServerMinute)
  const status = minute === null ? undefined : getOpenStatus(rules, new Date(minute * 60_000), timeZone)

  if (!status) {
    return null
  }

  const isOpen = status === 'open'

  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
        tone === 'light'
          ? isOpen
            ? 'bg-emerald-50 text-emerald-700'
            : 'bg-[var(--color-background)] text-[var(--color-text-muted)]'
          : isOpen
            ? 'bg-emerald-400/10 text-emerald-300'
            : 'bg-white/5 text-[var(--color-footer-muted)]'
      ].join(' ')}
      role="status"
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${isOpen ? 'bg-emerald-400' : 'bg-[var(--color-primary)]'}`} />
      {isOpen ? 'Ouvert maintenant' : 'Fermé'}
    </span>
  )
}
