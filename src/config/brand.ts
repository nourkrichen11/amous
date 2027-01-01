/**
 * Brand identity of the store (trade name and logo files).
 *
 * The SVG/PNG files live in /public/brand. Use the `*-white` variants on dark
 * backgrounds (header bar, footer, admin sidebar): the navy wordmark is unreadable there.
 */
export const BRAND_NAME = 'Amous BricoStar'

/** Horizontal logo (star + wordmark), for light backgrounds. */
export const BRAND_LOGO = '/brand/amous-bricostar-horizontal.svg'
/** Horizontal logo with a white wordmark, for dark backgrounds. */
export const BRAND_LOGO_WHITE = '/brand/amous-bricostar-horizontal-white.svg'
/** Stacked logo (star above the wordmark), for square-ish spaces on light backgrounds. */
export const BRAND_LOGO_STACKED = '/brand/amous-bricostar-stacked.svg'
/** Stacked logo with a white wordmark, for dark backgrounds. */
export const BRAND_LOGO_STACKED_WHITE = '/brand/amous-bricostar-stacked-white.svg'
/** The star mark alone. */
export const BRAND_ICON = '/brand/amous-bricostar-icon.svg'
/** Raster version of the horizontal logo (emails, Open Graph, seed media). */
export const BRAND_LOGO_PNG = '/brand/amous-bricostar-horizontal.png'

/**
 * The root layout appends " | <site name>" to every page title. A title that already
 * names the brand (e.g. an SEO title typed in the admin) is kept as-is instead, so the
 * name never appears twice in the browser tab or in Google.
 */
export function pageTitle(title: string): string | { absolute: string } {
  return /amous/i.test(title) ? { absolute: title } : title
}
