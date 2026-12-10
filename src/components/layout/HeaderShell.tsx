'use client'

import { ChevronDown, Menu, Search, ShoppingCart, UserRound, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import type { AuthUserSummary } from '@/features/auth/types'
import { CART_UPDATED_EVENT } from '@/features/cart/events'
import type { HeaderData, HeaderNavItem } from '@/features/homepage/types'
import type { Locale } from '@/i18n/config'
import { t } from '@/i18n/config'

type HeaderShellProps = {
  data: HeaderData
  locale: Locale
}

type HeaderStateResponse = {
  cartCount: number
  currentUser: AuthUserSummary | null
  wishlistCount: number
}

const frenchCaptureNavigation: HeaderNavItem[] = [
  { id: 'home', label: 'Accueil', url: '/' },
  { id: 'shop', label: 'Boutique', url: '/boutique' },
  { id: 'categories', isCategoryTrigger: true, label: 'Catégories', url: '/nos-categories' },
  { id: 'brands', label: 'Marques', url: '/marques' },
  { id: 'offers', label: 'Offres', url: '/offres' },
  { id: 'blog', label: 'Blog', url: '/blog' },
  { id: 'about', label: '\u00c0 propos', url: '/a-propos' },
  { id: 'contact', label: 'Contact', url: '/contact' }
]

const activeRouteAliases: Record<string, string[]> = {
  about: ['/a-propos'],
  blog: ['/blog'],
  brands: ['/marques'],
  categories: ['/categories', '/nos-categories', '/c'],
  contact: ['/contact'],
  home: ['/'],
  offers: ['/offres'],
  shop: ['/boutique']
}

function normalizeNavPath(value: string) {
  const pathOnly = value.split(/[?#]/)[0] || '/'
  const withoutTrailingSlash = pathOnly.length > 1 ? pathOnly.replace(/\/+$/, '') : pathOnly

  return withoutTrailingSlash.replace(/^\/(fr|en|ar)(?=\/|$)/, '') || '/'
}

function getActivePaths(item: HeaderNavItem) {
  const configuredPaths = item.url.includes('?') || item.url.includes('#') ? [] : [normalizeNavPath(item.url)]

  return [...new Set([...configuredPaths, ...(activeRouteAliases[item.id] ?? [])])]
}

function getActiveNavItemId(pathname: string, items: HeaderNavItem[]) {
  const normalizedPath = normalizeNavPath(pathname)
  const exactMatch = items.find((item) => getActivePaths(item).includes(normalizedPath))

  if (exactMatch) {
    return exactMatch.id
  }

  return items.find((item) =>
    getActivePaths(item).some((href) => href !== '/' && normalizedPath.startsWith(`${href}/`))
  )?.id
}

const WHATSAPP_DISPLAY = '21 028 038'
const WHATSAPP_URL = 'https://wa.me/21621028038'

function WhatsAppIcon({ size = 24 }: { size?: number }) {
  return (
    <svg aria-hidden="true" fill="#25D366" height={size} viewBox="0 0 24 24" width={size} xmlns="http://www.w3.org/2000/svg">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  )
}

function HeaderLogo({ logoUrl, siteLabel }: { logoUrl?: string; siteLabel: string }) {
  return (
    <Link
      aria-label={siteLabel}
      className="inline-flex min-h-[52px] items-center rounded-sm text-[var(--color-text)]"
      href={`/`}
    >
      {logoUrl ? (
        <span className="relative block h-[52px] w-[112px] shrink-0 overflow-hidden rounded-lg bg-[var(--color-secondary)] p-3">
          <Image alt={siteLabel} className="object-contain object-center" fill sizes="112px" src={logoUrl} unoptimized />
        </span>
      ) : (
        <span className="text-2xl font-black tracking-normal text-[var(--color-primary)]">Amous</span>
      )}
    </Link>
  )
}

function HeaderIconButton({
  badge,
  children,
  href,
  label,
  text
}: {
  badge?: number
  children: ReactNode
  href?: string
  label: string
  text?: string
}) {
  const className =
    'relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-sm text-[var(--color-text)] transition-colors hover:text-[var(--color-primary)]'

  const badgeValue = typeof badge === 'number' ? Math.max(0, Math.min(badge, 99)) : undefined

  const content = (
    <>
      {children}
      {text ? <span className="text-base font-medium">{text}</span> : null}
      {typeof badgeValue === 'number' ? (
        <span className="absolute -end-1.5 -top-1.5 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[11px] font-bold text-white">
          {badgeValue}
        </span>
      ) : null}
    </>
  )

  if (href) {
    return (
      <Link aria-label={label} className={className} href={href}>
        {content}
      </Link>
    )
  }

  return (
    <button aria-label={label} className={className} type="button">
      {content}
    </button>
  )
}

export function HeaderShell({ data, locale }: HeaderShellProps) {
  const pathname = usePathname() || `/`
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [compact, setCompact] = useState(false)
  const [cartCount, setCartCount] = useState(0)
  const [currentUser, setCurrentUser] = useState<AuthUserSummary | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const wasDrawerOpen = useRef(false)

  const isRtl = locale === 'ar'
  const logoUrl = '/logo2.jpg'
  const searchPlaceholder = locale === 'fr' ? 'Rechercher...' : data.searchPlaceholder
  const desktopNav = useMemo(
    () => (locale === 'fr' ? frenchCaptureNavigation : data.navigationItems.slice(0, 9)),
    [data.navigationItems, locale]
  )
  const activeNavId = useMemo(() => getActiveNavItemId(pathname, desktopNav), [desktopNav, pathname])
  const accountHref = currentUser ? `/mon-compte` : `/connexion`
  const accountText = currentUser ? 'Mon compte' : locale === 'fr' ? 'Se connecter' : t(locale, 'navigation.account')

  useEffect(() => {
    if (typeof fetch !== 'function') {
      return
    }

    const controller = new AbortController()

    const loadHeaderState = async () => {
      try {
        const response = await fetch('/api/storefront/header-state', {
          cache: 'no-store',
          credentials: 'same-origin',
          signal: controller.signal
        })

        if (!response.ok) {
          return
        }

        const payload = (await response.json()) as Partial<HeaderStateResponse>

        if (typeof payload.cartCount === 'number') {
          setCartCount(payload.cartCount)
        }

        setCurrentUser(payload.currentUser ?? null)
      } catch (error) {
        if ((error as Error).name !== 'AbortError') {
          console.error('Unable to load header state', error)
        }
      }
    }

    void loadHeaderState()

    // Add-to-cart redirects are soft navigations, so the header does not remount:
    // refresh the count when the page signals a cart change.
    const onCartUpdated = () => void loadHeaderState()
    window.addEventListener(CART_UPDATED_EVENT, onCartUpdated)

    return () => {
      controller.abort()
      window.removeEventListener(CART_UPDATED_EVENT, onCartUpdated)
    }
  }, [])

  useEffect(() => {
    if (!data.stickyHeaderEnabled) {
      return
    }

    const handleScroll = () => {
      setCompact(window.scrollY > 16)
    }

    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })

    return () => window.removeEventListener('scroll', handleScroll)
  }, [data.stickyHeaderEnabled])

  useEffect(() => {
    if (!drawerOpen) {
      if (wasDrawerOpen.current) {
        triggerRef.current?.focus()
      }
      wasDrawerOpen.current = false
      return
    }

    wasDrawerOpen.current = true
    closeRef.current?.focus()

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrawerOpen(false)
      }
    }

    document.addEventListener('keydown', handleEscape)

    return () => document.removeEventListener('keydown', handleEscape)
  }, [drawerOpen])

  return (
    <header
      className={[
        data.stickyHeaderEnabled ? 'sticky top-0 z-40' : 'relative',
        'border-b border-[var(--color-border)] bg-white'
      ].join(' ')}
      data-compact={compact}
    >
      <div
        className={[
          'container-wide transition-[padding] duration-200',
          compact ? 'py-2 md:py-0' : 'py-3 md:py-0'
        ].join(' ')}
      >
        <div className="grid items-center gap-3 md:min-h-[76px] md:grid-cols-[auto_minmax(16rem,1fr)_auto] md:gap-7">
          <div className="flex min-w-0 items-center justify-between gap-3 md:justify-start">
            <button
              aria-expanded={drawerOpen}
              aria-label={t(locale, 'navigation.menu')}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-sm border border-[var(--color-border)] bg-white md:hidden"
              ref={triggerRef}
              type="button"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu aria-hidden="true" size={22} />
            </button>
            <HeaderLogo logoUrl={logoUrl} siteLabel="Amous" />
            {data.showCart ? (
              <div className="md:hidden">
                <HeaderIconButton badge={cartCount} href={`/panier`} label={t(locale, 'navigation.cart')}>
                  <ShoppingCart aria-hidden="true" size={20} />
                </HeaderIconButton>
              </div>
            ) : null}
          </div>

          <form action={`/recherche`} className="hidden md:block">
            <label className="sr-only" htmlFor="header-search-desktop">
              {t(locale, 'navigation.search')}
            </label>
            <div className="mx-auto flex min-h-[46px] w-full max-w-[880px] items-center rounded-lg border border-[#d9dee7] bg-white px-4 shadow-[0_1px_0_rgb(15_23_42/0.03)]">
              <Search aria-hidden="true" className="me-3 shrink-0 text-[#98a2b3]" size={20} strokeWidth={2} />
              <input
                className="w-full bg-transparent text-base text-[var(--color-text)] outline-none placeholder:text-[#667085] [unicode-bidi:plaintext]"
                dir="auto"
                id="header-search-desktop"
                name="q"
                placeholder={searchPlaceholder}
                type="search"
              />
              <span aria-hidden="true" className="ms-4 hidden items-center gap-1 lg:flex">
                <kbd className="rounded-md border border-[#d9dee7] bg-[#f8fafc] px-2 py-1 font-mono text-xs text-[#667085] shadow-sm">Ctrl</kbd>
                <kbd className="rounded-md border border-[#d9dee7] bg-[#f8fafc] px-2 py-1 font-mono text-xs text-[#667085] shadow-sm">K</kbd>
              </span>
            </div>
          </form>

          <div className="hidden items-center justify-end gap-4 md:flex">
            {data.showAccount ? (
              <HeaderIconButton href={accountHref} label={t(locale, 'navigation.account')} text={accountText}>
                <UserRound aria-hidden="true" size={25} strokeWidth={2} />
              </HeaderIconButton>
            ) : null}
            <a
              aria-label={`WhatsApp ${WHATSAPP_DISPLAY}`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-sm text-[var(--color-text)] transition-colors hover:text-[#25D366]"
              href={WHATSAPP_URL}
              rel="noopener noreferrer"
              target="_blank"
            >
              <WhatsAppIcon size={28} />
              <span className="whitespace-nowrap text-base font-medium" dir="ltr">
                {WHATSAPP_DISPLAY}
              </span>
            </a>
            {data.showCart ? (
              <HeaderIconButton badge={cartCount} href={`/panier`} label={t(locale, 'navigation.cart')}>
                <ShoppingCart aria-hidden="true" size={31} strokeWidth={2} />
              </HeaderIconButton>
            ) : null}
          </div>
        </div>

        <form action={`/recherche`} className="mt-3 md:hidden">
          <label className="sr-only" htmlFor="header-search-mobile">
            {t(locale, 'navigation.search')}
          </label>
          <div className="flex min-h-[48px] items-center rounded-lg border border-[var(--color-border)] bg-white px-3 shadow-[var(--shadow-subtle)]">
            <Search aria-hidden="true" className="me-2 shrink-0 text-[var(--color-text-muted)]" size={18} />
            <input
              className="w-full bg-transparent text-[15px] outline-none [unicode-bidi:plaintext]"
              dir="auto"
              id="header-search-mobile"
              name="q"
              placeholder={searchPlaceholder}
              type="search"
            />
          </div>
        </form>

        <nav
          aria-label={t(locale, 'navigation.primary')}
          className={[
            'hidden border-t border-[var(--color-border)] md:block',
            compact ? 'pt-0' : 'pt-0'
          ].join(' ')}
        >
          <ul className="flex flex-wrap items-center gap-x-0 gap-y-1">
            {desktopNav.map((item) => {
              const active = item.id === activeNavId

              return (
                <li key={item.id}>
                  <Link
                    aria-current={active ? 'page' : undefined}
                    aria-haspopup={item.isCategoryTrigger ? 'menu' : undefined}
                    className={[
                      'relative inline-flex min-h-[54px] items-center gap-1.5 px-4 text-[15px] font-medium transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-center after:scale-x-0 after:bg-[var(--color-primary)] after:transition-transform lg:px-5 lg:text-base',
                      active
                        ? 'text-[var(--color-primary)] after:scale-x-100'
                        : 'text-[var(--color-text)] hover:text-[var(--color-primary)]'
                    ].join(' ')}
                    data-mega-menu-trigger={item.isCategoryTrigger ? 'true' : undefined}
                    href={item.url}
                  >
                    <span>{item.label}</span>
                    {item.isCategoryTrigger ? <ChevronDown aria-hidden="true" className={isRtl ? 'rotate-180' : ''} size={16} /> : null}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      </div>

      {drawerOpen ? (
        <div className="fixed inset-0 z-50 bg-black/45" onClick={() => setDrawerOpen(false)}>
          <aside
            aria-label={t(locale, 'navigation.menu')}
            aria-modal="true"
            className={[
              'absolute top-0 flex h-full w-[min(90vw,24rem)] flex-col border-[var(--color-border)] bg-[var(--color-surface)] shadow-xl',
              isRtl ? 'right-0 border-l' : 'left-0 border-r'
            ].join(' ')}
            role="dialog"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-4">
              <HeaderLogo logoUrl={logoUrl} siteLabel="Amous" />
              <button
                aria-label={t(locale, 'common.close')}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-sm border border-[var(--color-border)]"
                ref={closeRef}
                type="button"
                onClick={() => setDrawerOpen(false)}
              >
                <X aria-hidden="true" size={20} />
              </button>
            </div>

            <nav aria-label={t(locale, 'navigation.primary')} className="overflow-y-auto px-4 py-4">
              <ul className="grid gap-2">
                {data.showAccount ? (
                  <li>
                    <Link
                      className="flex min-h-[48px] items-center justify-between rounded-sm border border-[var(--color-border)] px-3 text-base font-medium"
                      href={accountHref}
                      onClick={() => setDrawerOpen(false)}
                    >
                      <span>{accountText}</span>
                    </Link>
                  </li>
                ) : null}
                {desktopNav.map((item) => {
                  const active = item.id === activeNavId

                  return (
                    <li key={item.id}>
                      <Link
                        aria-current={active ? 'page' : undefined}
                        className={[
                          'flex min-h-[48px] items-center justify-between rounded-sm border px-3 text-base font-medium',
                          active
                            ? 'border-[var(--color-text)] bg-[color:color-mix(in_srgb,var(--color-primary)_10%,white_90%)]'
                            : 'border-[var(--color-border)]'
                        ].join(' ')}
                        href={item.url}
                        onClick={() => setDrawerOpen(false)}
                      >
                        <span>{item.label}</span>
                        {item.isCategoryTrigger ? <ChevronDown aria-hidden="true" size={18} /> : null}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </nav>
          </aside>
        </div>
      ) : null}
    </header>
  )
}
