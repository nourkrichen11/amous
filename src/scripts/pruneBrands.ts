/**
 * Removes every brand except the ones to keep (default: `total`).
 *
 * Usage:
 *   npx tsx src/scripts/pruneBrands.ts                 # dry run: lists brands and what would be deleted
 *   npx tsx src/scripts/pruneBrands.ts --apply         # deletes the brands
 *   npx tsx src/scripts/pruneBrands.ts --keep=total,x  # custom slugs to keep
 *
 * Products linked to a deleted brand are kept; their brand field is simply cleared.
 */
import { config as loadEnv } from 'dotenv'
import { getPayload } from 'payload'

loadEnv({ path: '.env.local', quiet: true })
loadEnv({ quiet: true })

async function main() {
  const argv = process.argv.slice(2)
  const apply = argv.includes('--apply')
  const keepArg = argv.find((arg) => arg.startsWith('--keep='))?.split('=')[1]
  const keep = new Set((keepArg ?? 'total').split(',').map((slug) => slug.trim().toLowerCase()).filter(Boolean))

  const { default: configPromise } = await import('@payload-config')
  const payload = await getPayload({ config: configPromise })

  const { docs: brands } = await payload.find({ collection: 'brands', depth: 0, limit: 1000, overrideAccess: true, pagination: false })

  const toDelete = []
  for (const brand of brands) {
    const { totalDocs } = await payload.count({ collection: 'products', overrideAccess: true, where: { brand: { equals: brand.id } } })
    const kept = keep.has(String(brand.slug).toLowerCase())
    console.log(`${kept ? 'KEEP  ' : 'DELETE'}  ${brand.name} (${brand.slug}) — ${totalDocs} product(s)`)
    if (!kept) toDelete.push(brand)
  }

  if (!apply) {
    console.log(`\nDry run: ${toDelete.length} brand(s) would be deleted. Re-run with --apply to delete them.`)
    process.exit(0)
  }

  for (const brand of toDelete) {
    await payload.delete({ collection: 'brands', id: brand.id, overrideAccess: true })
    console.log(`Deleted ${brand.name}`)
  }

  console.log(`\nDone: ${toDelete.length} brand(s) deleted.`)
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
