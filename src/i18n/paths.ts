import { siteLocale } from './config'

const LEGACY_LOCALE_PREFIX = /^\/(?:fr|ar)(?=[/?#]|$)/

/**
 * Public storefront URLs (`/panier`) are served by the internal `/[locale]`
 * routes (`/fr/panier`) through a middleware rewrite. Next.js caches pages
 * under the internal route, so `revalidatePath` needs that path:
 * `routePath('/panier')` → `/fr/panier`, `routePath('/')` → `/fr`.
 */
export function routePath(publicPath: string): string {
  const pathname = publicPath.split(/[?#]/)[0] || '/'
  return pathname === '/' ? `/${siteLocale}` : `/${siteLocale}${pathname}`
}

/**
 * CMS content (header menu, hero buttons, footer links) was written when every
 * storefront URL started with /fr or /ar. The storefront now lives at the site
 * root, so strip that prefix: `/fr/boutique?x=1` → `/boutique?x=1`, `/fr` → `/`.
 * External URLs and already-clean paths are returned unchanged.
 */
export function toStorefrontPath(url: string): string
export function toStorefrontPath(url: string | undefined): string | undefined
export function toStorefrontPath(url: string | undefined): string | undefined {
  if (!url) {
    return url
  }

  const trimmed = url.trim()

  if (!LEGACY_LOCALE_PREFIX.test(trimmed)) {
    return trimmed
  }

  const stripped = trimmed.replace(LEGACY_LOCALE_PREFIX, '')
  return stripped.startsWith('/') ? stripped : `/${stripped}`
}
