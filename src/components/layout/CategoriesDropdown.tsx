'use client'

import { ArrowRight, ChevronDown } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

export type HeaderCategory = {
  name: string
  slug: string
  productCount?: number
  children: Array<{ name: string; slug: string }>
}

type CategoriesDropdownProps = {
  categories: HeaderCategory[]
  /** Classes of the trigger link, shared with the other nav items. */
  className: string
  href: string
  isRtl?: boolean
  label: ReactNode
  linkProps?: { 'aria-current'?: 'page' }
}

/** Subcategories listed per column before the "Voir tout" link. */
const MAX_CHILDREN = 5
/** Small grace period so the panel doesn't close while the pointer travels from the link to it. */
const CLOSE_DELAY_MS = 150

/**
 * "Catégories" nav item: hovering (or keyboard focus) opens a panel with every
 * main category and its subcategories; clicking the label still goes to /nos-categories.
 */
export function CategoriesDropdown({ categories, className, href, isRtl, label, linkProps }: CategoriesDropdownProps) {
  const [open, setOpen] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const rootRef = useRef<HTMLLIElement>(null)
  /** Set while Escape returns focus to the label, so that focus doesn't reopen the panel. */
  const skipFocusOpen = useRef(false)
  const panelId = useId()

  const cancelClose = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
  }
  const show = () => {
    cancelClose()
    setOpen(true)
  }
  const scheduleClose = () => {
    cancelClose()
    closeTimer.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS)
  }

  useEffect(() => () => cancelClose(), [])

  if (categories.length === 0) {
    return (
      <li>
        <Link className={className} href={href} {...linkProps}>
          {label}
          <ChevronDown aria-hidden="true" size={16} />
        </Link>
      </li>
    )
  }

  return (
    <li
      className="static"
      onBlur={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget as Node | null)) {
          setOpen(false)
        }
      }}
      onFocus={() => {
        if (skipFocusOpen.current) {
          skipFocusOpen.current = false
          return
        }
        show()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false)
          skipFocusOpen.current = true
          rootRef.current?.querySelector<HTMLAnchorElement>('a')?.focus()
          skipFocusOpen.current = false
        }
      }}
      onMouseEnter={show}
      onMouseLeave={scheduleClose}
      ref={rootRef}
    >
      <Link aria-controls={panelId} aria-expanded={open} aria-haspopup="true" className={className} href={href} {...linkProps}>
        {label}
        <ChevronDown aria-hidden="true" className={`transition-transform duration-200 ${open ? 'rotate-180' : isRtl ? 'rotate-180' : ''}`} size={16} />
      </Link>

      <div
        className={[
          'absolute inset-x-0 top-full z-40 border-t border-[var(--color-border)] bg-white shadow-[0_18px_40px_rgba(15,23,42,0.12)] transition-[opacity,visibility] duration-150',
          open ? 'visible opacity-100' : 'invisible opacity-0'
        ].join(' ')}
        id={panelId}
        // Following any link in the panel closes it.
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('a')) setOpen(false)
        }}
      >
        <div className="container-wide py-6">
          <ul className="grid grid-cols-2 gap-x-8 gap-y-6 lg:grid-cols-4 xl:grid-cols-5" role="list">
            {categories.map((category) => {
              const children = category.children.slice(0, MAX_CHILDREN)
              const hiddenCount = category.children.length - children.length

              return (
                <li className="min-w-0" key={category.slug}>
                  <Link
                    className="group flex items-baseline justify-between gap-2 text-sm font-bold text-[var(--color-navy)] hover:text-[var(--color-primary)]"
                    href={`/c/${category.slug}`}
                    tabIndex={open ? undefined : -1}
                  >
                    <span className="truncate">{category.name}</span>
                    {typeof category.productCount === 'number' ? (
                      <span className="shrink-0 text-xs font-medium text-[var(--color-text-muted)] tabular-nums">{category.productCount}</span>
                    ) : null}
                  </Link>
                  {children.length > 0 ? (
                    <ul className="mt-2 grid gap-1" role="list">
                      {children.map((child) => (
                        <li key={child.slug}>
                          <Link
                            className="block truncate text-sm text-[var(--color-text-muted)] hover:text-[var(--color-primary)]"
                            href={`/c/${category.slug}?sub=${encodeURIComponent(child.slug)}`}
                            tabIndex={open ? undefined : -1}
                          >
                            {child.name}
                          </Link>
                        </li>
                      ))}
                      {hiddenCount > 0 ? (
                        <li>
                          <Link
                            className="text-sm font-semibold text-[var(--color-primary)] hover:underline"
                            href={`/c/${category.slug}`}
                            tabIndex={open ? undefined : -1}
                          >
                            Voir tout (+{hiddenCount})
                          </Link>
                        </li>
                      ) : null}
                    </ul>
                  ) : null}
                </li>
              )
            })}
          </ul>

          <div className="mt-6 border-t border-[var(--color-border)] pt-4">
            <Link
              className="inline-flex items-center gap-2 text-sm font-bold text-[var(--color-navy)] hover:text-[var(--color-primary)]"
              href={href}
              tabIndex={open ? undefined : -1}
            >
              Toutes les catégories
              <ArrowRight aria-hidden="true" className="rtl:rotate-180" size={16} />
            </Link>
          </div>
        </div>
      </div>
    </li>
  )
}
