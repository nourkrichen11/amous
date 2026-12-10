'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { FormSection } from '@/components/admin/FormSection'

type Counters = {
  created: number
  errors: number
  imagesDownloaded: number
  imagesRepaired: number
  processed: number
  skipped: number
  updated: number
}

type JobState = {
  counters: Counters
  finishedAt?: string
  log: string[]
  options?: { brandName: string; shopUrl: string }
  phase: 'idle' | 'fetching' | 'importing' | 'done' | 'failed' | 'stopped'
  startedAt?: string
  total: number
}

type Preview = {
  available: number
  byCategory: Record<string, number>
  existing: number
  found: number
  missingCategories: string[]
  missingImageFiles: number
  origin: string
  selected: number
  toCreate: number
  toProcess: number
}

type FormState = {
  brandName: string
  limit: string
  repairImages: boolean
  shopUrl: string
  skipImages: boolean
  skipUnavailable: boolean
  stock: string
  updateExisting: boolean
}

const phaseLabels: Record<JobState['phase'], string> = {
  done: 'Terminé',
  failed: 'Échec',
  fetching: 'Lecture du catalogue…',
  idle: 'Aucun import lancé',
  importing: 'Import en cours…',
  stopped: 'Arrêté'
}

async function callApi<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/catalogue-import/${path}`, {
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'include',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    method: body === undefined ? 'GET' : 'POST'
  })
  const json = (await response.json()) as T & { error?: string }
  if (!response.ok) throw new Error(json.error || `Erreur HTTP ${response.status}`)
  return json
}

function Checkbox({ checked, description, label, onChange }: { checked: boolean; description: string; label: string; onChange: (value: boolean) => void }) {
  return (
    <label className="amous-import__check">
      <input checked={checked} onChange={(event) => onChange(event.target.checked)} type="checkbox" />
      <span>
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
    </label>
  )
}

export function AdminCatalogueImportPanel({ defaultBrand, defaultShopUrl }: { defaultBrand: string; defaultShopUrl: string }) {
  const [form, setForm] = useState<FormState>({
    brandName: defaultBrand,
    limit: '',
    repairImages: true,
    shopUrl: defaultShopUrl,
    skipImages: false,
    skipUnavailable: false,
    stock: '20',
    updateExisting: false
  })
  const [preview, setPreview] = useState<Preview | null>(null)
  const [job, setJob] = useState<JobState | null>(null)
  const [busy, setBusy] = useState<'preview' | 'start' | 'stop' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const logRef = useRef<HTMLPreElement>(null)

  const running = job?.phase === 'fetching' || job?.phase === 'importing'

  const refresh = useCallback(async () => {
    try {
      setJob(await callApi<JobState>('status'))
    } catch (refreshError) {
      setError((refreshError as Error).message)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    callApi<JobState>('status')
      .then((state) => {
        if (!cancelled) setJob(state)
      })
      .catch((loadError: Error) => {
        if (!cancelled) setError(loadError.message)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => void refresh(), 2000)
    return () => window.clearInterval(timer)
  }, [refresh, running])

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
  }, [job?.log.length])

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
    setPreview(null)
  }

  const payload = () => ({
    brandName: form.brandName,
    limit: form.limit ? Number(form.limit) : undefined,
    repairImages: form.repairImages,
    shopUrl: form.shopUrl,
    skipImages: form.skipImages,
    skipUnavailable: form.skipUnavailable,
    stock: Number(form.stock || 0),
    updateExisting: form.updateExisting
  })

  const runPreview = async () => {
    setBusy('preview')
    setError(null)
    try {
      setPreview(await callApi<Preview>('preview', payload()))
    } catch (previewError) {
      setError((previewError as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const start = async () => {
    setBusy('start')
    setError(null)
    try {
      setJob(await callApi<JobState>('start', payload()))
      setPreview(null)
    } catch (startError) {
      setError((startError as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const stop = async () => {
    setBusy('stop')
    try {
      setJob(await callApi<JobState>('stop', {}))
    } finally {
      setBusy(null)
    }
  }

  const counters = job?.counters
  const percent = job && job.total > 0 ? Math.round((job.counters.processed / job.total) * 100) : 0

  return (
    <div className="amous-import">
      <FormSection description="Adresse de la boutique fournisseur (Shopify) et marque à attribuer aux produits." title="1. Source">
        <div className="amous-import__grid">
          <label className="amous-import__field">
            <span>Adresse de la boutique</span>
            <input disabled={running} onChange={(event) => update('shopUrl', event.target.value)} placeholder="https://totaltunisia.com" value={form.shopUrl} />
          </label>
          <label className="amous-import__field">
            <span>Marque</span>
            <input disabled={running} onChange={(event) => update('brandName', event.target.value)} value={form.brandName} />
          </label>
          <label className="amous-import__field">
            <span>Stock des produits disponibles</span>
            <input disabled={running} min={0} onChange={(event) => update('stock', event.target.value)} type="number" value={form.stock} />
            <small>Les produits en rupture chez le fournisseur sont créés avec un stock de 0.</small>
          </label>
          <label className="amous-import__field">
            <span>Limiter à N produits (test)</span>
            <input disabled={running} min={0} onChange={(event) => update('limit', event.target.value)} placeholder="Tous" type="number" value={form.limit} />
          </label>
        </div>
      </FormSection>

      <FormSection title="2. Options">
        <div className="amous-import__checks">
          <Checkbox
            checked={form.repairImages}
            description="Re-télécharge les photos dont le fichier est absent du serveur et ajoute les photos aux produits qui n'en ont pas."
            label="Réparer les images manquantes"
            onChange={(value) => update('repairImages', value)}
          />
          <Checkbox
            checked={form.updateExisting}
            description="Met à jour nom, prix, descriptions et caractéristiques des produits déjà importés. Le stock n'est jamais modifié."
            label="Mettre à jour les produits existants"
            onChange={(value) => update('updateExisting', value)}
          />
          <Checkbox
            checked={form.skipUnavailable}
            description="N'importe pas les produits en rupture chez le fournisseur."
            label="Ignorer les produits indisponibles"
            onChange={(value) => update('skipUnavailable', value)}
          />
          <Checkbox
            checked={form.skipImages}
            description="Import plus rapide, sans aucune photo."
            label="Ne pas importer les images"
            onChange={(value) => update('skipImages', value)}
          />
        </div>
      </FormSection>

      <FormSection description="Analysez d'abord pour voir ce qui sera fait, puis lancez l'import." title="3. Lancer">
        <div className="amous-import__actions">
          <button className="amous-admin-button amous-admin-button--secondary" disabled={running || busy !== null} onClick={runPreview} type="button">
            {busy === 'preview' ? 'Analyse…' : 'Analyser'}
          </button>
          <button className="amous-admin-button amous-admin-button--primary" disabled={running || busy !== null || !preview} onClick={start} type="button">
            {busy === 'start' ? 'Démarrage…' : "Lancer l'import"}
          </button>
          {running ? (
            <button className="amous-admin-button amous-admin-button--danger" disabled={busy !== null} onClick={stop} type="button">
              Arrêter
            </button>
          ) : null}
        </div>

        {error ? <p className="amous-import__error">{error}</p> : null}

        {preview ? (
          <div className="amous-import__preview">
            <dl className="amous-import__stats">
              <div>
                <dt>Produits trouvés</dt>
                <dd>{preview.found}</dd>
              </div>
              <div>
                <dt>Disponibles</dt>
                <dd>{preview.available}</dd>
              </div>
              <div>
                <dt>À créer</dt>
                <dd>{preview.toCreate}</dd>
              </div>
              <div>
                <dt>Déjà présents</dt>
                <dd>{preview.existing}</dd>
              </div>
              <div>
                <dt>Images manquantes sur le serveur</dt>
                <dd>{preview.missingImageFiles}</dd>
              </div>
              <div>
                <dt>Produits à traiter</dt>
                <dd>{preview.toProcess}</dd>
              </div>
            </dl>
            {preview.missingCategories.length > 0 ? (
              <p className="amous-import__error">Catégories absentes de la base : {preview.missingCategories.join(', ')}. Créez-les avant de lancer l&apos;import.</p>
            ) : null}
            <p className="amous-import__categories">
              {Object.entries(preview.byCategory)
                .sort((a, b) => b[1] - a[1])
                .map(([slug, count]) => `${slug} (${count})`)
                .join(' · ')}
            </p>
          </div>
        ) : null}
      </FormSection>

      <FormSection title="Suivi">
        <p className={`amous-import__phase amous-import__phase--${job?.phase ?? 'idle'}`}>
          {phaseLabels[job?.phase ?? 'idle']}
          {job?.options ? ` — ${job.options.shopUrl} (${job.options.brandName})` : ''}
        </p>
        {job && job.total > 0 ? (
          <>
            <div aria-label="Progression" aria-valuemax={100} aria-valuemin={0} aria-valuenow={percent} className="amous-import__progress" role="progressbar">
              <span style={{ width: `${percent}%` }} />
            </div>
            <p className="amous-import__progress-label">
              {job.counters.processed} / {job.total} produits ({percent} %)
            </p>
          </>
        ) : null}
        {counters ? (
          <dl className="amous-import__stats">
            <div>
              <dt>Créés</dt>
              <dd>{counters.created}</dd>
            </div>
            <div>
              <dt>Mis à jour</dt>
              <dd>{counters.updated}</dd>
            </div>
            <div>
              <dt>Images ajoutées</dt>
              <dd>{counters.imagesDownloaded}</dd>
            </div>
            <div>
              <dt>Images réparées</dt>
              <dd>{counters.imagesRepaired}</dd>
            </div>
            <div>
              <dt>Erreurs</dt>
              <dd>{counters.errors}</dd>
            </div>
          </dl>
        ) : null}
        {job && job.log.length > 0 ? (
          <pre className="amous-import__log" ref={logRef}>
            {job.log.join('\n')}
          </pre>
        ) : null}
      </FormSection>
    </div>
  )
}
