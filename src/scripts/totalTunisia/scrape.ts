/**
 * Scrapes every product of the TOTAL Tunisia Shopify store and writes a
 * normalized snapshot to data/imports/total-tunisia.json, ready for
 * `npm run import:total`.
 *
 *   npm run scrape:total
 */
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { dedupeSkus, normalizeProduct, type ShopifyProduct, TOTAL_SOURCE_ORIGIN } from './normalize'

export const SNAPSHOT_PATH = path.resolve('data/imports/total-tunisia.json')
const PAGE_SIZE = 250
const MAX_PAGES = 100

async function fetchPage(page: number): Promise<ShopifyProduct[]> {
  const url = `${TOTAL_SOURCE_ORIGIN}/products.json?limit=${PAGE_SIZE}&page=${page}`

  for (let attempt = 1; attempt <= 4; attempt += 1) {
    let response: Response

    try {
      response = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (catalogue-import)' } })
    } catch (error) {
      console.warn(`page ${page}: erreur réseau (tentative ${attempt}/4)`, (error as Error).message)
      await new Promise((resolve) => setTimeout(resolve, attempt * 2000))
      continue
    }

    if (response.ok) {
      const body = (await response.json()) as { products: ShopifyProduct[] }
      return body.products
    }

    if (response.status !== 429 && response.status < 500) {
      throw new Error(`GET ${url} → HTTP ${response.status}`)
    }

    await new Promise((resolve) => setTimeout(resolve, attempt * 2000))
  }

  throw new Error(`GET ${url} failed after retries`)
}

async function scrape() {
  const raw: ShopifyProduct[] = []

  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const products = await fetchPage(page)
    if (products.length === 0) break
    raw.push(...products)
    console.log(`page ${page}: ${products.length} produits (total ${raw.length})`)
    await new Promise((resolve) => setTimeout(resolve, 500))
  }

  const products = dedupeSkus(raw.map(normalizeProduct))
  const byCategory = new Map<string, number>()
  products.forEach((product) => byCategory.set(product.categorySlug, (byCategory.get(product.categorySlug) ?? 0) + 1))

  await mkdir(path.dirname(SNAPSHOT_PATH), { recursive: true })
  await writeFile(
    SNAPSHOT_PATH,
    JSON.stringify({ products, scrapedAt: new Date().toISOString(), source: TOTAL_SOURCE_ORIGIN }, null, 2)
  )

  console.log(`\n${products.length} produits écrits dans ${SNAPSHOT_PATH}`)
  console.log(`disponibles: ${products.filter((product) => product.available).length}`)
  console.log('répartition par catégorie:')
  ;[...byCategory.entries()].sort((a, b) => b[1] - a[1]).forEach(([slug, count]) => console.log(`  ${slug}: ${count}`))
}

scrape().catch((error) => {
  console.error(error)
  process.exit(1)
})
