#!/usr/bin/env node
// One-off: rebuild the Payload media folder after leaving Vercel Blob.
//
// For every row of the `media` table it writes the original file under its
// exact `filename`, then every resized variant Payload recorded
// (sizes_*_filename, with the stored width/height), into --out.
//
// Where originals come from, by media.metadata_source:
//   total-tunisia:image:<id>   -> image URL in data/imports/total-tunisia.json
//   amous-category-icon:<slug> -> <local>/media/<filename> (old local upload dir)
//   category-image:<slug>      -> <local>/public/images/categories/<filename>
//   category-placeholder:<slug>-> <local>/public/images/categories/category-placeholder.webp
//   local-placeholder          -> <local>/public/hero1.jpg or public/logo2.jpg
//
// Usage (on the VPS, from a release folder so `sharp` resolves):
//   node scripts/restore-media.mjs --rows rows.json --snapshot total-tunisia.json \
//     --local ~/media-restore/local --out /srv/amous/shared/media
//
// Safe to re-run: files that already exist are skipped.
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .join(' ')
    .split('--')
    .filter(Boolean)
    .map((part) => {
      const [key, ...rest] = part.trim().split(' ')
      return [key, rest.join(' ')]
    })
)
for (const key of ['rows', 'snapshot', 'local', 'out']) {
  if (!args[key]) throw new Error(`Missing --${key}`)
}

const SIZES = ['thumbnail', 'card', 'gallery', 'banner']
const rows = JSON.parse(await readFile(args.rows, 'utf8'))
const snapshot = JSON.parse(await readFile(args.snapshot, 'utf8'))
const products = Array.isArray(snapshot) ? snapshot : snapshot.products
const imageUrlById = new Map(products.flatMap((p) => (p.images ?? []).map((img) => [String(img.id), img.url])))

await mkdir(args.out, { recursive: true })

const localFile = (...parts) => path.join(args.local, ...parts)

function localSourceFor(row) {
  const [kind] = (row.metadata_source ?? '').split(':')
  const candidates = {
    'amous-category-icon': [localFile('media', row.filename), localFile('media', 'amous-category-icons', row.filename)],
    'category-image': [localFile('public', 'images', 'categories', row.filename), localFile('media', row.filename)],
    'category-placeholder': [localFile('public', 'images', 'categories', 'category-placeholder.webp')],
    'local-placeholder': [localFile('public', row.filename === 'logo-amous.jpg' ? 'logo2.jpg' : row.filename)]
  }[kind]
  return candidates?.find((file) => existsSync(file))
}

async function download(url) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return Buffer.from(await response.arrayBuffer())
    } catch (error) {
      if (attempt === 3) throw error
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500))
    }
  }
}

async function loadOriginal(row) {
  const target = path.join(args.out, row.filename)
  if (existsSync(target)) return readFile(target)

  let data
  if ((row.metadata_source ?? '').startsWith('total-tunisia:image:')) {
    const id = row.metadata_source.split(':').pop()
    const url = imageUrlById.get(id)
    if (!url) throw new Error(`no URL for TOTAL image ${id}`)
    data = await download(url)
  } else {
    const file = localSourceFor(row)
    if (!file) throw new Error(`no local file for ${row.metadata_source}`)
    data = await readFile(file)
  }
  await writeFile(target, data)
  return data
}

async function restore(row) {
  const original = await loadOriginal(row)
  let variants = 0
  for (const size of SIZES) {
    const filename = row[`sizes_${size}_filename`]
    const width = Number(row[`sizes_${size}_width`])
    const height = Number(row[`sizes_${size}_height`])
    if (!filename || !width || !height) continue
    const target = path.join(args.out, filename)
    if (existsSync(target)) continue
    // Same transform Payload applies for imageSizes with position 'center'.
    await sharp(original).resize(width, height, { fit: 'cover', position: 'centre' }).toFile(target)
    variants += 1
  }
  return variants
}

const failures = []
let done = 0
let variantCount = 0
const queue = [...rows]
const CONCURRENCY = 6

await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    for (let row = queue.shift(); row; row = queue.shift()) {
      try {
        // Await first, then add: `x += await f()` reads x before awaiting and
        // loses updates from the other concurrent workers.
        const written = await restore(row)
        variantCount += written
      } catch (error) {
        failures.push({ id: row.id, filename: row.filename, error: error.message })
      }
      done += 1
      if (done % 50 === 0) console.log(`${done}/${rows.length}`)
    }
  })
)

console.log(`Done: ${rows.length - failures.length}/${rows.length} originals, ${variantCount} resized variants written.`)
if (failures.length) {
  console.log(`${failures.length} failures:`)
  for (const failure of failures) console.log(`  #${failure.id} ${failure.filename}: ${failure.error}`)
  process.exitCode = 1
}
