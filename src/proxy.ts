import { NextResponse, type NextRequest } from 'next/server'

import { siteLocale } from '@/i18n/config'

// Paths that are not part of the French storefront and must reach their own
// routes untouched (Payload admin/API, back office, Next internals).
const PASSTHROUGH_PREFIXES = ['/admin', '/api', '/backoffice', '/_next']

// Old language-prefixed URLs (/fr/..., /ar/...) from before the storefront
// became French-only at the root.
const LEGACY_LOCALE_PREFIX = /^\/(fr|ar)(?=\/|$)/

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl

  if (PASSTHROUGH_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return NextResponse.next()
  }

  // Permanently send old /fr/... and /ar/... links (bookmarks, search results,
  // URLs stored in CMS content) to the unprefixed French page.
  if (LEGACY_LOCALE_PREFIX.test(pathname)) {
    const url = request.nextUrl.clone()
    url.pathname = pathname.replace(LEGACY_LOCALE_PREFIX, '') || '/'
    url.search = search
    return NextResponse.redirect(url, 308)
  }

  // Serve the French storefront from the root: /boutique renders the internal
  // /fr/boutique route while the browser keeps the clean URL.
  const url = request.nextUrl.clone()
  url.pathname = pathname === '/' ? `/${siteLocale}` : `/${siteLocale}${pathname}`
  return NextResponse.rewrite(url)
}

export const config = {
  // Skip static assets (anything with a file extension) and metadata routes.
  matcher: ['/((?!_next/|favicon.ico|robots.txt|sitemap.xml|placeholders/|images/|.*\\.[a-zA-Z0-9]+$).*)']
}
