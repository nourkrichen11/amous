import { ArrowRight, Tag } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { CartStatusNotice } from '@/components/cart/CartStatusNotice'
import { CatalogueToolbar } from '@/components/catalogue/CatalogueToolbar'
import { Pagination } from '@/components/catalogue/Pagination'
import { Breadcrumbs } from '@/components/navigation/Breadcrumbs'
import { ProductGrid } from '@/components/product/ProductGrid'
import { ProductImage } from '@/components/product/ProductImage'
import { getActiveFilters, getClearFiltersHref } from '@/features/catalogue/activeFilters'
import { pickTopDeals } from '@/features/catalogue/bonsPlans'
import { getAllParentCategories, getBrands, getProducts } from '@/features/catalogue/data'
import { buildListingQuery } from '@/features/catalogue/listingQuery'
import { getDiscountPercent } from '@/features/catalogue/pricing'
import { normalizeSearchParams, withoutTransientParams } from '@/features/catalogue/searchParams'
import type { ProductItem } from '@/features/catalogue/types'
import { buildCatalogueHref } from '@/features/catalogue/url'
import type { Locale } from '@/i18n/config'
import { isLocale } from '@/i18n/config'
import { getPublicSiteUrl } from '@/lib/env'
import { formatTNDMillimes } from '@/lib/formatting/currency'

type BonsPlansPageProps = {
  params: Promise<{ locale: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export const dynamic = 'force-dynamic'

const PATH = '/bons-plans'
const TITLE = 'Bons plans'
const DESCRIPTION = 'Outillage, quincaillerie et équipements à prix réduit chez Amous BricoStar à Sfax : toutes les promotions du moment, livrées partout en Tunisie.'

export async function generateMetadata(): Promise<Metadata> {
  return {
    alternates: { canonical: PATH },
    description: DESCRIPTION,
    openGraph: { description: DESCRIPTION, title: TITLE },
    title: TITLE
  }
}

const SORT_OPTIONS = [
  { label: 'Plus récents', value: 'new' },
  { label: 'Prix croissant', value: 'price-asc' },
  { label: 'Prix décroissant', value: 'price-desc' },
  { label: 'Nom (A–Z)', value: 'name' }
] as const
const DEFAULT_SORT = 'new'
const DEFAULT_PAGE_SIZE = 24
/** How many promotional products are scanned to find the biggest discounts. */
const TOP_DEALS_SCAN = 48

const AVAILABLE_STOCK: ProductItem['stockStatus'][] = ['in_stock', 'low_stock']

function TopDealCard({ locale, product, rank }: { locale: Locale; product: ProductItem; rank: number }) {
  const discount = getDiscountPercent(product)

  return (
    <Link
      className="group relative flex h-full gap-3 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white p-2.5 transition hover:-translate-y-0.5 hover:border-[var(--color-navy)]/30 hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)]"
      href={`/p/${product.slug}`}
    >
      <div className="relative aspect-square w-20 shrink-0 self-start overflow-hidden rounded-[var(--radius-md)] bg-[var(--color-image-well)] sm:w-24">
        <ProductImage image={product.images[0]} name={product.name} sizes="96px" />
        <span className="absolute start-1.5 top-1.5 rounded-full bg-[var(--color-primary)] px-1.5 py-0.5 text-[11px] font-bold text-white">
          <span className="sr-only">Remise de </span>-{discount}%
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--color-primary)]">{rank === 1 ? 'Meilleure remise' : `Top remise n°${rank}`}</p>
        <h3 className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-[var(--color-navy)] group-hover:underline">{product.name}</h3>
        {product.brand ? <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">{product.brand.name}</p> : null}
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-1">
          <span className="text-base font-bold text-[var(--color-text)]">{formatTNDMillimes(product.publicPrice, locale)}</span>
          <span className="text-sm text-[var(--color-text-muted)] line-through">{formatTNDMillimes(product.previousPrice ?? 0, locale)}</span>
        </div>
        <p className="text-xs font-semibold text-emerald-700">Économisez {formatTNDMillimes((product.previousPrice ?? 0) - product.publicPrice, locale)}</p>
      </div>
    </Link>
  )
}

export default async function BonsPlansPage({ params, searchParams }: BonsPlansPageProps) {
  const { locale: rawLocale } = await params
  const locale = isLocale(rawLocale) ? rawLocale : 'fr'
  const rawParams = normalizeSearchParams(await searchParams)
  // `promotion` is implied by this page, so it never appears as a removable filter.
  const { promotion: _promotion, ...resolvedParams } = withoutTransientParams(rawParams)

  const [categories, brands] = await Promise.all([getAllParentCategories(locale), getBrands(locale)])
  const selectedCategory = categories.find((category) => category.slug === resolvedParams.category)
  const selectedSubcategory = selectedCategory?.children?.find((category) => category.slug === resolvedParams.subcategory)
  const categoryIds = selectedSubcategory
    ? [selectedSubcategory.id]
    : selectedCategory
      ? [selectedCategory.id, ...(selectedCategory.children?.map((category) => category.id) ?? [])]
      : undefined

  const listingQuery = buildListingQuery(resolvedParams, {
    categoryIds,
    defaultPageSize: DEFAULT_PAGE_SIZE,
    defaultSort: DEFAULT_SORT,
    locale,
    sortOptions: SORT_OPTIONS.map((option) => option.value)
  })
  const query = {
    ...listingQuery,
    promotion: true,
    // A deal you can't buy isn't a deal: out-of-stock items only show when the stock filter asks for them.
    stockStatuses: listingQuery.stockStatuses?.length ? listingQuery.stockStatuses : AVAILABLE_STOCK
  }
  const [listing, dealPool] = await Promise.all([
    getProducts(query),
    getProducts({ locale, page: 1, pageSize: TOP_DEALS_SCAN, promotion: true, sort: 'new', stockStatuses: AVAILABLE_STOCK })
  ])

  const hasFilters = Object.keys(resolvedParams).some((key) => !['page', 'limit', 'sort', 'view'].includes(key))
  const topDeals = hasFilters || listing.page > 1 ? [] : pickTopDeals(dealPool.products)
  const sourcePath = buildCatalogueHref(PATH, resolvedParams, { page: resolvedParams.page })
  const clearHref = getClearFiltersHref(PATH, resolvedParams)

  const siteUrl = getPublicSiteUrl().replace(/\/$/, '')
  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', item: `${siteUrl}/`, name: 'Accueil', position: 1 },
        { '@type': 'ListItem', item: `${siteUrl}${PATH}`, name: TITLE, position: 2 }
      ]
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      itemListElement: listing.products.map((product, index) => ({ '@type': 'ListItem', position: index + 1, url: `${siteUrl}/p/${product.slug}` })),
      name: TITLE
    }
  ]

  return (
    <main className="bg-[var(--color-background)] pb-8 lg:pb-12" id="main-content">
      <script dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replaceAll('<', '\\u003c') }} type="application/ld+json" />

      <div className="container-catalog pt-4 sm:pt-5">
        <Breadcrumbs items={[{ label: TITLE }]} locale={locale} />

        <h1 className="sr-only">{TITLE}</h1>

        {topDeals.length > 0 ? (
          <section aria-labelledby="top-deals-title" className="mt-7 lg:mt-9">
            <h2 className="text-lg font-bold text-[var(--color-navy)] sm:text-xl" id="top-deals-title">
              Les meilleures remises
            </h2>
            <ul className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3 lg:gap-4" role="list">
              {topDeals.map((product, index) => (
                <li className="min-w-0" key={String(product.id)}>
                  <TopDealCard locale={locale} product={product} rank={index + 1} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="mt-7 min-w-0 lg:mt-9" id="tous-les-bons-plans">

          <section aria-labelledby="all-deals-title" className="min-w-0">
            <h2 className="mb-3 text-lg font-bold text-[var(--color-navy)] sm:text-xl" id="all-deals-title">
              Tous les bons plans
            </h2>
            <CartStatusNotice locale={locale} params={rawParams} />
            <CatalogueToolbar
              activeFilters={getActiveFilters({ brands, categories, params: resolvedParams, path: PATH })}
              clearHref={clearHref}
              defaultPageSize={DEFAULT_PAGE_SIZE}
              defaultSort={DEFAULT_SORT}
              page={listing.page}
              pageSize={query.pageSize ?? DEFAULT_PAGE_SIZE}
              params={resolvedParams}
              path={PATH}
              sortOptions={SORT_OPTIONS}
              totalDocs={listing.totalDocs}
            />
            {listing.products.length > 0 ? (
              <>
                <ProductGrid density="compact" locale={locale} products={listing.products} sourcePath={sourcePath} view={resolvedParams.view === 'list' ? 'list' : 'grid'} />
                <Pagination page={listing.page} pathname={PATH} searchParams={resolvedParams} totalPages={listing.totalPages} />
              </>
            ) : (
              <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border)] bg-white px-6 py-12 text-center">
                <Tag aria-hidden="true" className="mx-auto text-[var(--color-primary)]" size={28} />
                <h3 className="mt-3 text-lg font-bold text-[var(--color-navy)]">{hasFilters ? 'Aucun bon plan ne correspond à vos filtres.' : 'Pas de bon plan pour le moment.'}</h3>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--color-text-muted)]">
                  {hasFilters ? 'Retirez un filtre pour voir plus de promotions.' : 'De nouvelles promotions arrivent régulièrement. En attendant, découvrez toute la boutique.'}
                </p>
                <Link
                  className="mt-5 inline-flex min-h-[var(--touch-target)] items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-primary)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)]"
                  href={hasFilters ? clearHref : '/boutique'}
                >
                  {hasFilters ? 'Réinitialiser les filtres' : 'Voir la boutique'}
                  <ArrowRight aria-hidden="true" className="rtl:rotate-180" size={16} />
                </Link>
              </div>
            )}
          </section>
        </div>

        <section className="mt-10 overflow-hidden rounded-[var(--radius-lg)] bg-[var(--color-navy)] px-6 py-8 text-white sm:px-8 lg:mt-14 lg:flex lg:items-center lg:justify-between lg:gap-8 lg:px-10">
          <div>
            <h2 className="text-xl font-bold sm:text-2xl">Professionnels : besoin de grandes quantités ?</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">
              Envoyez-nous vos références et quantités, nous vous préparons un devis adapté.
            </p>
          </div>
          <Link
            className="mt-5 inline-flex min-h-[var(--touch-target)] shrink-0 items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-primary)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)] lg:mt-0"
            href="/contact"
          >
            Demander un devis
            <ArrowRight aria-hidden="true" className="rtl:rotate-180" size={16} />
          </Link>
        </section>
      </div>
    </main>
  )
}
