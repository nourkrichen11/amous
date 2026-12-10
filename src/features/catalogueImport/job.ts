import type { Payload } from 'payload'

import { revalidateStorefrontTags, STOREFRONT_TAGS } from '@/lib/cache/storefront'

import type { ImportCounters, ImportOptions } from './runner'
import { runCatalogueImport } from './runner'
import { fetchShopifyCatalogue, imageSourcePrefix, normalizeShopOrigin } from './shopify'

/**
 * One catalogue import at a time, run in the background of the Next server
 * (the VPS runs a single long-lived process). State lives on globalThis so
 * the API route that starts it and the one that polls it share it, and the
 * admin page can be closed and reopened while it runs. It is lost on a
 * server restart — harmless, since the import can simply be started again
 * and skips what already exists.
 */
export type ImportJobState = {
  counters: ImportCounters
  finishedAt?: string
  log: string[]
  options?: Omit<ImportOptions, 'imageSourcePrefix'> & { shopUrl: string }
  phase: 'idle' | 'fetching' | 'importing' | 'done' | 'failed' | 'stopped'
  startedAt?: string
  total: number
}

const emptyCounters = (): ImportCounters => ({ created: 0, errors: 0, imagesDownloaded: 0, imagesRepaired: 0, processed: 0, skipped: 0, updated: 0 })

type JobStore = { state: ImportJobState; stopRequested: boolean }

const globalStore = globalThis as typeof globalThis & { __amousCatalogueImport?: JobStore }

function store(): JobStore {
  globalStore.__amousCatalogueImport ??= { state: { counters: emptyCounters(), log: [], phase: 'idle', total: 0 }, stopRequested: false }
  return globalStore.__amousCatalogueImport
}

const MAX_LOG_LINES = 300

function log(line: string) {
  const { state } = store()
  const stamp = new Date().toLocaleTimeString('fr-FR', { hour12: false, timeZone: 'Africa/Tunis' })
  state.log.push(`[${stamp}] ${line}`)
  if (state.log.length > MAX_LOG_LINES) state.log.splice(0, state.log.length - MAX_LOG_LINES)
  console.log(`[catalogue-import] ${line}`)
}

export function getImportJobState(): ImportJobState {
  return store().state
}

export function isImportRunning() {
  const { phase } = store().state
  return phase === 'fetching' || phase === 'importing'
}

export function requestImportStop() {
  if (isImportRunning()) {
    store().stopRequested = true
    log('Arrêt demandé, fin du produit en cours…')
  }
}

export function startImportJob(payload: Payload, options: Omit<ImportOptions, 'imageSourcePrefix'> & { shopUrl: string }) {
  if (isImportRunning()) {
    throw new Error('Un import est déjà en cours.')
  }

  const origin = normalizeShopOrigin(options.shopUrl)
  const jobStore = store()
  jobStore.stopRequested = false
  jobStore.state = {
    counters: emptyCounters(),
    log: [],
    options: { ...options, shopUrl: origin },
    phase: 'fetching',
    startedAt: new Date().toISOString(),
    total: 0
  }

  // Deliberately not awaited: the HTTP request returns at once and the admin
  // page polls the status endpoint.
  void (async () => {
    const { state } = jobStore

    try {
      log(`Lecture du catalogue ${origin}…`)
      const products = await fetchShopifyCatalogue(origin, (page, total) => log(`page ${page} lue (${total} produits)`))
      log(`${products.length} produits trouvés sur la boutique.`)

      state.phase = 'importing'
      const counters = await runCatalogueImport(
        payload,
        products,
        { ...options, imageSourcePrefix: imageSourcePrefix(origin) },
        {
          log,
          onProgress: (current, total) => {
            state.counters = { ...current }
            state.total = total
          },
          shouldStop: () => jobStore.stopRequested
        }
      )

      state.counters = { ...counters }
      state.phase = jobStore.stopRequested ? 'stopped' : 'done'
    } catch (error) {
      state.phase = 'failed'
      log(`Échec : ${(error as Error).message}`)
    } finally {
      state.finishedAt = new Date().toISOString()

      try {
        await revalidateStorefrontTags([STOREFRONT_TAGS.products, STOREFRONT_TAGS.homepage, STOREFRONT_TAGS.brands, STOREFRONT_TAGS.categories, STOREFRONT_TAGS.promotions])
      } catch {
        log("Le cache du site n'a pas pu être vidé : les pages se mettront à jour d'elles-mêmes (1 h au plus).")
      }
    }
  })()

  return jobStore.state
}
