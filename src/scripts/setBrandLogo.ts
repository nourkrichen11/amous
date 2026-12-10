/**
 * Uploads an image and sets it as a brand's logo.
 *
 *   npm run brand:logo -- <brand-slug> <image-path> "<alt text>"
 *   npm run brand:logo -- total ./total-logo.png "Logo TOTAL"
 *
 * Idempotent: the media is matched by metadata.source = brand-logo:<slug>,
 * so re-running only re-links the existing upload.
 */
import { getPayload } from 'payload'

async function setBrandLogo() {
  const [slug, filePath, alt] = process.argv.slice(2)
  if (!slug || !filePath) {
    throw new Error('Usage: npm run brand:logo -- <brand-slug> <image-path> "<alt text>"')
  }

  const { default: configPromise } = await import('@payload-config')
  const payload = await getPayload({ config: configPromise })

  const brand = (
    await payload.find({ collection: 'brands', limit: 1, overrideAccess: true, where: { slug: { equals: slug } } })
  ).docs[0]
  if (!brand) throw new Error(`No brand with slug "${slug}"`)

  const source = `brand-logo:${slug}`
  const existing = (
    await payload.find({ collection: 'media', limit: 1, overrideAccess: true, where: { 'metadata.source': { equals: source } } })
  ).docs[0]

  const media =
    existing ??
    (await payload.create({
      collection: 'media',
      data: { altFr: alt || `Logo ${brand.name}`, metadata: { source } },
      filePath,
      overrideAccess: true
    }))

  await payload.update({ collection: 'brands', data: { logo: media.id }, id: brand.id, overrideAccess: true })

  console.log(`${brand.name}: logo = media #${media.id} (${media.filename})${existing ? ' (existing upload)' : ''}`)
}

setBrandLogo()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  })
