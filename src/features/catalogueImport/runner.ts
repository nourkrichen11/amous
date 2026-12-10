import { existsSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import type { Payload } from 'payload'

import { slugify } from '@/features/catalogue/productIdentifiers'

import type { NormalizedProduct } from './normalize'

/**
 * Catalogue import engine shared by the CLI (src/scripts/totalTunisia) and
 * the admin page (Catalogue → Import). Idempotent: products are matched by
 * slug, images by `metadata.source`, so a run can be repeated or resumed.
 * Images are written through Payload, i.e. into the server's MEDIA_DIR —
 * running it from the admin puts the files directly on the VPS disk.
 */
export type ImportOptions = {
  brandName: string
  /** Prefix of media.metadata.source, e.g. "total-tunisia" → "total-tunisia:image:<id>". */
  imageSourcePrefix: string
  limit?: number
  /** Re-download images whose file is missing on disk and attach images to existing products without any. */
  repairImages: boolean
  skipImages: boolean
  skipUnavailable: boolean
  /** Stock given to new products available at the source; unavailable ones get 0. */
  stock: number
  /** Refresh name, price, descriptions... of products already imported (stock is never touched). */
  updateExisting: boolean
}

export type ImportPlan = {
  existing: number
  missingCategories: string[]
  missingImageFiles: number
  toCreate: number
  toProcess: NormalizedProduct[]
  total: number
}

export type ImportCounters = {
  created: number
  errors: number
  imagesDownloaded: number
  imagesRepaired: number
  processed: number
  skipped: number
  updated: number
}

export type ImportHooks = {
  log: (line: string) => void
  onProgress?: (counters: ImportCounters, total: number) => void
  shouldStop?: () => boolean
}

const mediaStaticDir = (payload: Payload) => path.resolve(String(payload.collections.media.config.upload?.staticDir || 'media'))

function selectProducts(products: NormalizedProduct[], options: Pick<ImportOptions, 'limit' | 'skipUnavailable'>) {
  let selected = options.skipUnavailable ? products.filter((product) => product.available) : products
  if (options.limit && options.limit > 0) selected = selected.slice(0, options.limit)
  return selected
}

async function findExistingSlugs(payload: Payload, slugs: string[]) {
  const existing = new Map<string, number | string>()

  for (let index = 0; index < slugs.length; index += 500) {
    const result = await payload.find({
      collection: 'products',
      depth: 0,
      limit: 500,
      overrideAccess: true,
      pagination: false,
      select: { slug: true },
      where: { slug: { in: slugs.slice(index, index + 500) } }
    })
    result.docs.forEach((doc) => existing.set(String(doc.slug), doc.id))
  }

  return existing
}

type MediaRecord = { filename?: string | null; id: number | string; source: string }

async function findImportedMedia(payload: Payload, prefix: string) {
  const result = await payload.find({
    collection: 'media',
    depth: 0,
    limit: 100000,
    overrideAccess: true,
    pagination: false,
    select: { filename: true, metadata: true },
    where: { 'metadata.source': { like: `${prefix}:image:` } }
  })
  const bySource = new Map<string, MediaRecord>()
  for (const doc of result.docs as Array<{ filename?: string | null; id: number | string; metadata?: { source?: string | null } | null }>) {
    const source = doc.metadata?.source
    if (source) bySource.set(source, { filename: doc.filename, id: doc.id, source })
  }
  return bySource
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

export async function planImport(payload: Payload, products: NormalizedProduct[], options: ImportOptions): Promise<ImportPlan> {
  const selected = selectProducts(products, options)
  const existing = await findExistingSlugs(payload, selected.map((product) => product.slug))
  const categoryIds = await loadCategoryIds(payload, [...new Set(selected.map((product) => product.categorySlug))])
  const missingCategories = [...new Set(selected.map((product) => product.categorySlug))].filter((slug) => !categoryIds.has(slug))
  const media = await findImportedMedia(payload, options.imageSourcePrefix)
  const staticDir = mediaStaticDir(payload)
  const missingImageFiles = [...media.values()].filter((record) => !record.filename || !existsSync(path.join(staticDir, record.filename))).length

  const toProcess = selected.filter((product) => !existing.has(product.slug) || options.updateExisting || options.repairImages)

  return {
    existing: existing.size,
    missingCategories,
    missingImageFiles,
    toCreate: selected.length - existing.size,
    toProcess,
    total: selected.length
  }
}

async function downloadImage(url: string, directory: string): Promise<string> {
  let lastError: unknown

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const contentType = response.headers.get('content-type') ?? ''
      if (contentType && !contentType.startsWith('image/')) throw new Error(`type ${contentType}`)
      const fileName = decodeURIComponent(new URL(url).pathname.split('/').pop() ?? 'image.jpg').replace(/[^a-zA-Z0-9._-]/g, '-')
      const filePath = path.join(directory, fileName)
      await writeFile(filePath, Buffer.from(await response.arrayBuffer()))
      return filePath
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500))
    }
  }

  throw new Error(`Téléchargement impossible ${url}: ${(lastError as Error)?.message}`)
}

async function upsertBrand(payload: Payload, name: string) {
  const slug = slugify(name)
  const existing = await payload.find({
    collection: 'brands',
    limit: 1,
    overrideAccess: true,
    where: { or: [{ slug: { equals: slug } }, { name: { equals: name } }] }
  })
  if (existing.docs[0]) return existing.docs[0].id

  const created = await payload.create({
    collection: 'brands',
    context: { skipRevalidation: true },
    data: { active: true, displayOrder: 0, name, slug },
    locale: 'fr',
    overrideAccess: true
  })
  return created.id
}

export async function runCatalogueImport(payload: Payload, products: NormalizedProduct[], options: ImportOptions, hooks: ImportHooks) {
  const plan = await planImport(payload, products, options)

  if (plan.missingCategories.length > 0) {
    throw new Error(`Catégories absentes de la base : ${plan.missingCategories.join(', ')}.`)
  }

  hooks.log(`${plan.total} produits sélectionnés · ${plan.toCreate} à créer · ${plan.existing} déjà présents · ${plan.missingImageFiles} fichier(s) image manquant(s)`)

  const existingSlugs = await findExistingSlugs(payload, plan.toProcess.map((product) => product.slug))
  const categoryIds = await loadCategoryIds(payload, [...new Set(plan.toProcess.map((product) => product.categorySlug))])
  const media = await findImportedMedia(payload, options.imageSourcePrefix)
  const staticDir = mediaStaticDir(payload)
  const brandId = await upsertBrand(payload, options.brandName)
  const tempDirectory = await mkdtemp(path.join(os.tmpdir(), 'catalogue-import-'))
  const counters: ImportCounters = { created: 0, errors: 0, imagesDownloaded: 0, imagesRepaired: 0, processed: 0, skipped: 0, updated: 0 }
  const total = plan.toProcess.length

  /** Reuses, repairs (file missing on disk) or creates the media of a product. */
  async function upsertImages(product: NormalizedProduct) {
    const ids: Array<number | string> = []

    for (const [index, image] of product.images.entries()) {
      const source = `${options.imageSourcePrefix}:image:${image.id}`
      const known = media.get(source)
      const fileMissing = known && (!known.filename || !existsSync(path.join(staticDir, known.filename)))

      if (known && !fileMissing) {
        ids.push(known.id)
        continue
      }

      const filePath = await downloadImage(image.url, tempDirectory)

      try {
        if (known) {
          // Same media document (product links stay valid), new file on disk.
          await payload.update({ collection: 'media', data: {}, filePath, id: known.id, overrideAccess: true })
          counters.imagesRepaired += 1
          ids.push(known.id)
        } else {
          const created = await payload.create({
            collection: 'media',
            data: { altFr: index === 0 ? product.name : `${product.name} – vue ${index + 1}`, metadata: { source } },
            filePath,
            overrideAccess: true
          })
          media.set(source, { filename: created.filename, id: created.id, source })
          counters.imagesDownloaded += 1
          ids.push(created.id)
        }
      } finally {
        await rm(filePath, { force: true })
      }
    }

    return ids
  }

  try {
    for (const product of plan.toProcess) {
      if (hooks.shouldStop?.()) {
        hooks.log('Import arrêté à la demande.')
        break
      }

      const existingId = existingSlugs.get(product.slug)

      try {
        const images = options.skipImages ? [] : await upsertImages(product)

        if (existingId && !options.updateExisting) {
          // Repair-only pass: attach images when the product has none.
          if (images.length > 0) {
            const current = await payload.findByID({ collection: 'products', depth: 0, id: existingId, overrideAccess: true })
            if (!current.images || current.images.length === 0) {
              await payload.update({
                collection: 'products',
                context: { skipRevalidation: true, skipStockMovement: true },
                data: { images },
                id: existingId,
                overrideAccess: true
              })
            }
          }
          counters.skipped += 1
        } else {
          const data = {
            active: true,
            brand: brandId,
            category: categoryIds.get(product.categorySlug)!,
            fullDescription: product.fullDescription,
            ...(images.length > 0 ? { images } : {}),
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

          if (existingId) {
            await payload.update({
              collection: 'products',
              context: { skipRevalidation: true, skipStockMovement: true },
              data,
              id: existingId,
              locale: 'fr',
              overrideAccess: true
            })
            counters.updated += 1
          } else {
            await payload.create({
              collection: 'products',
              context: { skipRevalidation: true, skipStockMovement: true },
              data: { ...data, sku: product.sku, stockQuantity: product.available ? options.stock : 0, unit: 'piece' },
              locale: 'fr',
              overrideAccess: true
            })
            counters.created += 1
          }
        }
      } catch (error) {
        counters.errors += 1
        hooks.log(`ERREUR ${product.sku} (${product.slug}) : ${(error as Error).message.split('\n')[0]}`)
      }

      counters.processed += 1
      hooks.onProgress?.(counters, total)
    }
  } finally {
    await rm(tempDirectory, { force: true, recursive: true })
  }

  hooks.log(
    `Terminé : ${counters.created} créés, ${counters.updated} mis à jour, ${counters.imagesDownloaded} images ajoutées, ` +
      `${counters.imagesRepaired} images réparées, ${counters.errors} erreur(s).`
  )

  return counters
}
