import { dedupeSkus, normalizeProduct, type NormalizedProduct, type ShopifyProduct } from './normalize'

const PAGE_SIZE = 250
const MAX_PAGES = 100

/** "totaltunisia.com/collections/all" → "https://totaltunisia.com" */
export function normalizeShopOrigin(input: string): string {
  const trimmed = input.trim()
  const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)

  if (url.protocol !== 'https:') {
    throw new Error('Seules les boutiques en https sont acceptées.')
  }

  return url.origin
}

/**
 * Key stored in media.metadata.source so a re-run recognises images it
 * already imported. TOTAL keeps its historical prefix (first import).
 */
export function imageSourcePrefix(origin: string): string {
  const host = new URL(origin).hostname.replace(/^www\./, '')
  return host === 'totaltunisia.com' ? 'total-tunisia' : `shopify:${host}`
}

async function fetchPage(origin: string, page: number): Promise<ShopifyProduct[]> {
  const url = `${origin}/products.json?limit=${PAGE_SIZE}&page=${page}`

  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const response = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (catalogue-import)' } })

      if (response.ok) {
        const body = (await response.json()) as { products?: ShopifyProduct[] }
        if (!Array.isArray(body.products)) throw new Error("Cette adresse n'est pas une boutique Shopify (products.json introuvable).")
        return body.products
      }

      if (response.status !== 429 && response.status < 500) {
        throw new Error(`La boutique a répondu HTTP ${response.status} (${url}).`)
      }
    } catch (error) {
      if (attempt === 4 || (error instanceof Error && !/fetch failed|network|timeout/i.test(error.message))) throw error
    }

    await new Promise((resolve) => setTimeout(resolve, attempt * 2000))
  }

  throw new Error(`Impossible de lire ${url}.`)
}

/** Reads the whole public catalogue of a Shopify store and normalizes it for Amous. */
export async function fetchShopifyCatalogue(origin: string, onPage?: (page: number, total: number) => void): Promise<NormalizedProduct[]> {
  const raw: ShopifyProduct[] = []

  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const products = await fetchPage(origin, page)
    if (products.length === 0) break
    raw.push(...products)
    onPage?.(page, raw.length)
    await new Promise((resolve) => setTimeout(resolve, 400))
  }

  return dedupeSkus(raw.map((product) => normalizeProduct(product, origin)))
}
