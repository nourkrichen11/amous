import type { Endpoint, PayloadRequest } from 'payload'
import { z } from 'zod'

import { isAdminRole } from '@/access/isAdmin'

import { getImportJobState, isImportRunning, requestImportStop, startImportJob } from './job'
import { planImport } from './runner'
import { fetchShopifyCatalogue, imageSourcePrefix, normalizeShopOrigin } from './shopify'

const optionsSchema = z.object({
  brandName: z.string().trim().min(1, 'Indiquez la marque.').max(80),
  limit: z.coerce.number().int().min(0).max(100000).optional(),
  repairImages: z.boolean().default(true),
  shopUrl: z.string().trim().min(1, "Indiquez l'adresse de la boutique."),
  skipImages: z.boolean().default(false),
  skipUnavailable: z.boolean().default(false),
  stock: z.coerce.number().int().min(0).max(100000).default(20),
  updateExisting: z.boolean().default(false)
})

function forbidden() {
  return Response.json({ error: 'Accès réservé aux administrateurs.' }, { status: 403 })
}

async function readOptions(req: PayloadRequest) {
  const body = req.json ? await req.json() : {}
  const parsed = optionsSchema.safeParse(body)

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Paramètres invalides.')
  }

  return { ...parsed.data, limit: parsed.data.limit || undefined }
}

function errorResponse(error: unknown) {
  return Response.json({ error: (error as Error).message || 'Erreur inconnue.' }, { status: 400 })
}

/** Admin API behind the page Catalogue → Import (/admin/import). */
export const catalogueImportEndpoints: Endpoint[] = [
  {
    handler: async (req) => {
      if (!isAdminRole(req.user as never)) return forbidden()
      return Response.json(getImportJobState())
    },
    method: 'get',
    path: '/catalogue-import/status'
  },
  {
    handler: async (req) => {
      if (!isAdminRole(req.user as never)) return forbidden()

      try {
        const options = await readOptions(req)
        const origin = normalizeShopOrigin(options.shopUrl)
        const products = await fetchShopifyCatalogue(origin)
        const plan = await planImport(req.payload, products, { ...options, imageSourcePrefix: imageSourcePrefix(origin) })
        const byCategory: Record<string, number> = {}
        products.forEach((product) => {
          byCategory[product.categorySlug] = (byCategory[product.categorySlug] ?? 0) + 1
        })

        return Response.json({
          available: products.filter((product) => product.available).length,
          byCategory,
          existing: plan.existing,
          found: products.length,
          missingCategories: plan.missingCategories,
          missingImageFiles: plan.missingImageFiles,
          origin,
          selected: plan.total,
          toCreate: plan.toCreate,
          toProcess: plan.toProcess.length
        })
      } catch (error) {
        return errorResponse(error)
      }
    },
    method: 'post',
    path: '/catalogue-import/preview'
  },
  {
    handler: async (req) => {
      if (!isAdminRole(req.user as never)) return forbidden()

      try {
        if (isImportRunning()) throw new Error('Un import est déjà en cours.')
        const options = await readOptions(req)
        return Response.json(startImportJob(req.payload, options))
      } catch (error) {
        return errorResponse(error)
      }
    },
    method: 'post',
    path: '/catalogue-import/start'
  },
  {
    handler: async (req) => {
      if (!isAdminRole(req.user as never)) return forbidden()
      requestImportStop()
      return Response.json(getImportJobState())
    },
    method: 'post',
    path: '/catalogue-import/stop'
  }
]
