/**
 * Imports the TOTAL Tunisia snapshot (data/imports/total-tunisia.json, made by
 * `npm run scrape:total`) into Payload. Same engine as the admin page
 * Catalogue → Import (/admin/import), which is the recommended way on the
 * VPS: it writes the images straight into the server's MEDIA_DIR.
 *
 *   npm run import:total -- --dry-run          # nothing written, just a report
 *   npm run import:total -- --limit=5          # first 5 products only
 *   npm run import:total                       # everything
 *
 * Options:
 *   --dry-run            no write at all
 *   --limit=N            only the first N products of the snapshot
 *   --stock=N            stock given to products available on the source (default 20; unavailable → 0)
 *   --skip-unavailable   do not import products out of stock on the source
 *   --skip-images        do not download images
 *   --update-existing    also update products already present (stock is never overwritten)
 *   --repair-images      re-download images whose file is missing on disk
 */
import { config as loadEnv } from 'dotenv'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { getPayload } from 'payload'

import type { NormalizedProduct } from '@/features/catalogueImport/normalize'
import { TOTAL_SOURCE_ORIGIN } from '@/features/catalogueImport/normalize'
import { type ImportOptions, planImport, runCatalogueImport } from '@/features/catalogueImport/runner'
import { imageSourcePrefix } from '@/features/catalogueImport/shopify'

loadEnv({ path: '.env.local', quiet: true })
loadEnv({ quiet: true })

const SNAPSHOT_PATH = path.resolve('data/imports/total-tunisia.json')

function parseOptions(argv: string[]): ImportOptions & { dryRun: boolean } {
  const value = (name: string) => argv.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1]

  return {
    brandName: 'TOTAL',
    dryRun: argv.includes('--dry-run'),
    imageSourcePrefix: imageSourcePrefix(TOTAL_SOURCE_ORIGIN),
    limit: value('limit') ? Number(value('limit')) : undefined,
    repairImages: argv.includes('--repair-images'),
    skipImages: argv.includes('--skip-images'),
    skipUnavailable: argv.includes('--skip-unavailable'),
    stock: value('stock') ? Number(value('stock')) : 20,
    updateExisting: argv.includes('--update-existing')
  }
}

async function importTotal() {
  const options = parseOptions(process.argv.slice(2))
  const snapshot = JSON.parse(await readFile(SNAPSHOT_PATH, 'utf8')) as { products: NormalizedProduct[]; scrapedAt: string }
  console.log(`Snapshot du ${snapshot.scrapedAt}: ${snapshot.products.length} produits ${options.dryRun ? '(DRY RUN)' : ''}`)

  const { default: configPromise } = await import('@payload-config')
  const payload = await getPayload({ config: configPromise })

  if (options.dryRun) {
    const plan = await planImport(payload, snapshot.products, options)
    console.log(
      `Sélection: ${plan.total} · à créer: ${plan.toCreate} · déjà présents: ${plan.existing} · ` +
        `fichiers image manquants: ${plan.missingImageFiles} · catégories manquantes: ${plan.missingCategories.join(', ') || 'aucune'}`
    )
    process.exit(0)
  }

  const counters = await runCatalogueImport(payload, snapshot.products, options, {
    log: (line) => console.log(line),
    onProgress: (current, total) => {
      if (current.processed % 25 === 0 || current.processed === total) console.log(`… ${current.processed}/${total}`)
    }
  })

  process.exit(counters.errors > 0 ? 1 : 0)
}

importTotal().catch((error) => {
  console.error(error)
  process.exit(1)
})
