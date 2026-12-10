/**
 * Imports the TOTAL Tunisia snapshot (data/imports/total-tunisia.json, made by
 * `npm run scrape:total`) into Payload: brand TOTAL, products, and their
 * images (downloaded, then uploaded to the configured media storage).
 *
 * Idempotent: products are matched by slug, images by `metadata.source`, so
 * the script can be re-run (or resumed after a crash) safely.
 *
 *   npm run import:total -- --dry-run          # nothing written, just a report
 *   npm run import:total -- --limit=5          # first 5 products only
 *   npm run import:total                       # everything
 *
 * Options:
 *   --dry-run            no write at all
 *   --limit=N            only the first N products of the snapshot
 *   --stock=N            stock given to products available on the source (default 10; unavailable → 0)
 *   --skip-unavailable   do not import products out of stock on the source
 *   --skip-images        do not download/upload images
 *   --update-existing    also update products already present (stock is never overwritten)
 */
import { config as loadEnv } from 'dotenv'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { getPayload, type Payload } from 'payload'

import type { NormalizedProduct } from './normalize'

loadEnv({ path: '.env.local', quiet: true })
loadEnv({ quiet: true })

const SNAPSHOT_PATH = path.resolve('data/imports/total-tunisia.json')
const BRAND = { name: 'TOTAL', slug: 'total', website: 'https://www.totaltools.com' }

type Options = {
  dryRun: boolean
  limit?: number
  skipImages: boolean
  skipUnavailable: boolean
  stock: number
  updateExisting: boolean
}

function parseOptions(argv: string[]): Options {
  const value = (name: string) => argv.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1]
  const limit = value('limit')
  const stock = value('stock')

  return {
    dryRun: argv.includes('--dry-run'),
    limit: limit ? Number(limit) : undefined,
    skipImages: argv.includes('--skip-images'),
    skipUnavailable: argv.includes('--skip-unavailable'),
    stock: stock ? Number(stock) : 10,
    updateExisting: argv.includes('--update-existing')
  }
}

async function upsertBrand(payload: Payload) {
  const existing = await payload.find({
    collection: 'brands',
    limit: 1,
    overrideAccess: true,
    where: { or: [{ slug: { equals: BRAND.slug } }, { name: { equals: BRAND.name } }] }
  })

  if (existing.docs[0]) return existing.docs[0].id

  const created = await payload.create({
    collection: 'brands',
    data: { active: true, displayOrder: 0, name: BRAND.name, slug: BRAND.slug, website: BRAND.website },
    locale: 'fr',
    overrideAccess: true
  })

  return created.id
}

async function loadCategoryIds(payload: Payload, slugs: string[]) {
  const result = await payload.find({
    collection: 'categories',
    depth: 0,
    limit: 500,
    locale: 'fr',
    overrideAccess: true,
    pagination: false,
    where: { slug: { in: slugs } }
  })
  const ids = new Map<string, number | string>()
  result.docs.forEach((doc) => ids.set(String(doc.slug), doc.id))
  return ids
}

async function downloadImage(url: string, directory: string): Promise<string> {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const fileName = decodeURIComponent(new URL(url).pathname.split('/').pop() ?? 'image.jpg').replace(/[^a-zA-Z0-9._-]/g, '-')
      const filePath = path.join(directory, fileName)
      await writeFile(filePath, Buffer.from(await response.arrayBuffer()))
      return filePath
    } catch (error) {
      if (attempt === 3) throw new Error(`Téléchargement impossible ${url}: ${(error as Error).message}`)
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500))
    }
  }

  throw new Error('unreachable')
}

async function upsertImages(payload: Payload, product: NormalizedProduct, directory: string) {
  const ids: Array<number | string> = []

  for (const [index, image] of product.images.entries()) {
    const source = `total-tunisia:image:${image.id}`
    const existing = await payload.find({
      collection: 'media',
      limit: 1,
      overrideAccess: true,
      where: { 'metadata.source': { equals: source } }
    })

    if (existing.docs[0]) {
      ids.push(existing.docs[0].id)
      continue
    }

    const filePath = await downloadImage(image.url, directory)
    const media = await payload.create({
      collection: 'media',
      data: {
        altFr: index === 0 ? product.name : `${product.name} – vue ${index + 1}`,
        metadata: { source }
      },
      filePath,
      overrideAccess: true
    })
    await rm(filePath, { force: true })
    ids.push(media.id)
  }

  return ids
}

async function importTotal() {
  const options = parseOptions(process.argv.slice(2))
  const snapshot = JSON.parse(await readFile(SNAPSHOT_PATH, 'utf8')) as { products: NormalizedProduct[]; scrapedAt: string }
  let products = snapshot.products
  if (options.skipUnavailable) products = products.filter((product) => product.available)
  if (options.limit) products = products.slice(0, options.limit)

  console.log(`Snapshot du ${snapshot.scrapedAt}: ${products.length} produits à traiter ${options.dryRun ? '(DRY RUN)' : ''}`)

  const { default: configPromise } = await import('@payload-config')
  const payload = await getPayload({ config: configPromise })

  const categorySlugs = [...new Set(products.map((product) => product.categorySlug))]
  const categoryIds = await loadCategoryIds(payload, categorySlugs)
  const missingCategories = categorySlugs.filter((slug) => !categoryIds.has(slug))

  if (missingCategories.length > 0) {
    throw new Error(`Catégories absentes de la base: ${missingCategories.join(', ')}. Lancez d'abord npm run seed:categories.`)
  }

  const existingSlugs = new Set<string>()
  const existingResult = await payload.find({
    collection: 'products',
    depth: 0,
    limit: 5000,
    overrideAccess: true,
    pagination: false,
    select: { slug: true },
    where: { slug: { in: products.map((product) => product.slug) } }
  })
  existingResult.docs.forEach((doc) => existingSlugs.add(String(doc.slug)))

  const toCreate = products.filter((product) => !existingSlugs.has(product.slug))
  const toUpdate = options.updateExisting ? products.filter((product) => existingSlugs.has(product.slug)) : []

  console.log(`À créer: ${toCreate.length} · déjà présents: ${existingSlugs.size} · à mettre à jour: ${toUpdate.length}`)
  console.log(`Images à traiter: ${options.skipImages ? 0 : [...toCreate, ...toUpdate].reduce((sum, product) => sum + product.images.length, 0)}`)

  if (options.dryRun) {
    process.exit(0)
  }

  const brandId = await upsertBrand(payload)
  const tempDirectory = await mkdtemp(path.join(os.tmpdir(), 'total-import-'))
  const failures: Array<{ error: string; slug: string }> = []
  let created = 0
  let updated = 0
  const queue = [...toCreate, ...toUpdate]

  for (const [index, product] of queue.entries()) {
    const isUpdate = existingSlugs.has(product.slug)

    try {
      const images = options.skipImages ? undefined : await upsertImages(payload, product, tempDirectory)
      const data = {
        active: true,
        brand: brandId,
        category: categoryIds.get(product.categorySlug)!,
        fullDescription: product.fullDescription,
        ...(images && images.length > 0 ? { images } : {}),
        manufacturerReference: product.manufacturerReference,
        name: product.name,
        previousPrice: product.previousPrice ?? null,
        promotionalProduct: Boolean(product.previousPrice),
        publicPrice: product.publicPrice,
        seo: { description: product.shortDescription.slice(0, 160), title: product.name.slice(0, 70) },
        shortDescription: product.shortDescription,
        slug: product.slug,
        technicalAttributes: product.technicalAttributes,
        vatRate: 19
      }

      if (isUpdate) {
        const existing = await payload.find({
          collection: 'products',
          depth: 0,
          limit: 1,
          overrideAccess: true,
          where: { slug: { equals: product.slug } }
        })
        await payload.update({
          collection: 'products',
          context: { skipStockMovement: true },
          data,
          id: existing.docs[0]!.id,
          locale: 'fr',
          overrideAccess: true
        })
        updated += 1
      } else {
        await payload.create({
          collection: 'products',
          context: { skipStockMovement: true },
          data: {
            ...data,
            sku: product.sku,
            stockQuantity: product.available ? options.stock : 0,
            unit: 'piece'
          },
          locale: 'fr',
          overrideAccess: true
        })
        created += 1
      }

      console.log(`[${index + 1}/${queue.length}] ${isUpdate ? 'MAJ ' : 'OK  '} ${product.sku} – ${product.name.slice(0, 70)}`)
    } catch (error) {
      const message = (error as Error).message
      failures.push({ error: message, slug: product.slug })
      console.error(`[${index + 1}/${queue.length}] ERREUR ${product.slug}: ${message}`)
    }
  }

  await rm(tempDirectory, { force: true, recursive: true })

  console.log(`\nTerminé: ${created} créés, ${updated} mis à jour, ${failures.length} erreurs.`)
  if (failures.length > 0) {
    const reportPath = path.resolve('data/imports/total-tunisia-errors.json')
    await writeFile(reportPath, JSON.stringify(failures, null, 2))
    console.log(`Détail des erreurs: ${reportPath}`)
  }

  process.exit(failures.length > 0 ? 1 : 0)
}

importTotal().catch((error) => {
  console.error(error)
  process.exit(1)
})
