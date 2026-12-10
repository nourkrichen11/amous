/**
 * Scrapes every product of the TOTAL Tunisia Shopify store and writes a
 * normalized snapshot to data/imports/total-tunisia.json, ready for
 * `npm run import:total`. (The admin page Catalogue → Import does the same
 * thing directly on the server.)
 *
 *   npm run scrape:total
 */
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { TOTAL_SOURCE_ORIGIN } from '@/features/catalogueImport/normalize'
import { fetchShopifyCatalogue } from '@/features/catalogueImport/shopify'

const SNAPSHOT_PATH = path.resolve('data/imports/total-tunisia.json')

async function scrape() {
  const products = await fetchShopifyCatalogue(TOTAL_SOURCE_ORIGIN, (page, total) => console.log(`page ${page}: ${total} produits`))
  const byCategory = new Map<string, number>()
  products.forEach((product) => byCategory.set(product.categorySlug, (byCategory.get(product.categorySlug) ?? 0) + 1))

  await mkdir(path.dirname(SNAPSHOT_PATH), { recursive: true })
  await writeFile(SNAPSHOT_PATH, JSON.stringify({ products, scrapedAt: new Date().toISOString(), source: TOTAL_SOURCE_ORIGIN }, null, 2))

  console.log(`\n${products.length} produits écrits dans ${SNAPSHOT_PATH}`)
  console.log(`disponibles: ${products.filter((product) => product.available).length}`)
  console.log('répartition par catégorie:')
  ;[...byCategory.entries()].sort((a, b) => b[1] - a[1]).forEach(([slug, count]) => console.log(`  ${slug}: ${count}`))
}

scrape().catch((error) => {
  console.error(error)
  process.exit(1)
})
