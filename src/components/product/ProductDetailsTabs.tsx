'use client'

import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from 'react'

export type ProductDetailsTab = {
  content: ReactNode
  id: string
  label: string
}

/**
 * Tabs for the product page (Description / Caractéristiques techniques).
 * Every panel stays in the HTML (only `hidden`), so search engines still see
 * the whole description and spec table. Follows the WAI-ARIA tabs pattern:
 * arrow keys / Home / End move between tabs.
 */
export function ProductDetailsTabs({ tabs }: { tabs: ProductDetailsTab[] }) {
  const baseId = useId()
  const [activeId, setActiveId] = useState(tabs[0]?.id)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  if (tabs.length === 0) {
    return null
  }

  function focusTab(index: number) {
    const next = (index + tabs.length) % tabs.length
    setActiveId(tabs[next].id)
    tabRefs.current[next]?.focus()
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const isRtl = getComputedStyle(event.currentTarget).direction === 'rtl'
    const keys: Record<string, number> = {
      ArrowLeft: isRtl ? index + 1 : index - 1,
      ArrowRight: isRtl ? index - 1 : index + 1,
      End: tabs.length - 1,
      Home: 0
    }

    if (event.key in keys) {
      event.preventDefault()
      focusTab(keys[event.key])
    }
  }

  return (
    <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white">
      <div aria-label="Informations produit" className="flex gap-1 overflow-x-auto border-b border-[var(--color-border)] px-3 sm:px-5" role="tablist">
        {tabs.map((tab, index) => {
          const selected = tab.id === activeId

          return (
            <button
              aria-controls={`${baseId}-panel-${tab.id}`}
              aria-selected={selected}
              className={`-mb-px inline-flex min-h-[3.25rem] shrink-0 items-center border-b-2 px-3 text-base font-bold transition-colors sm:px-4 ${
                selected
                  ? 'border-[var(--color-primary)] text-[var(--color-navy-strong)]'
                  : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-navy-strong)]'
              }`}
              id={`${baseId}-tab-${tab.id}`}
              key={tab.id}
              onClick={() => setActiveId(tab.id)}
              onKeyDown={(event) => onKeyDown(event, index)}
              ref={(element) => {
                tabRefs.current[index] = element
              }}
              role="tab"
              tabIndex={selected ? 0 : -1}
              type="button"
            >
              {tab.label}
            </button>
          )
        })}
      </div>
      {tabs.map((tab) => (
        <div
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          hidden={tab.id !== activeId}
          id={`${baseId}-panel-${tab.id}`}
          key={tab.id}
          role="tabpanel"
          tabIndex={0}
        >
          {tab.content}
        </div>
      ))}
    </div>
  )
}
