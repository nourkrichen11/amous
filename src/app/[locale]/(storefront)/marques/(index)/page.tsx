import { ArrowRight, LayoutGrid, Package, Tag } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { BrandDirectoryCard } from '@/components/brand/BrandDirectoryCard'
import { Breadcrumbs } from '@/components/navigation/Breadcrumbs'
import { getBrandDirectory } from '@/features/catalogue/data'
import type { BrandDirectoryItem } from '@/features/catalogue/types'
import { t } from '@/i18n/config'
import { resolveLocaleFromParams } from '@/lib/locale/resolveLocale'

type BrandsPageProps = {
  params: Promise<{ locale: string }>
}

export const revalidate = 3600

/** Up to this many brands, cards use the wide (horizontal) layout. */
const WIDE_LAYOUT_MAX = 2
/** From this many brands on, the directory is grouped A–Z with a letter jump bar. */
const ALPHABET_MIN = 12

export async function generateMetadata({ params }: BrandsPageProps): Promise<Metadata> {
  const locale = await resolveLocaleFromParams(params)
  const title = t(locale, 'brands.metaTitle')
  const description = t(locale, 'brands.metaDescription')

  return {
    alternates: {
      canonical: `/marques`
    },
    description,
    openGraph: { description, title },
    title
  }
}

function letterOf(name: string) {
  const first = name.trim().charAt(0).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
  return /[A-Z]/.test(first) ? first : '#'
}

function groupByLetter(brands: BrandDirectoryItem[], locale: string) {
  const groups = new Map<string, BrandDirectoryItem[]>()
  ;[...brands]
    .sort((a, b) => a.name.localeCompare(b.name, locale, { sensitivity: 'base' }))
    .forEach((brand) => {
      const letter = letterOf(brand.name)
      groups.set(letter, [...(groups.get(letter) ?? []), brand])
    })

  return [...groups.entries()].sort(([a], [b]) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b)))
}

export default async function BrandsPage({ params }: BrandsPageProps) {
  const locale = await resolveLocaleFromParams(params)
  const brands = await getBrandDirectory(locale)
  const title = t(locale, 'brands.title')
  const totalProducts = brands.reduce((sum, brand) => sum + brand.productCount, 0)
  const totalCategories = new Set(brands.flatMap((brand) => brand.topCategories.map((category) => category.slug))).size
  const wide = brands.length <= WIDE_LAYOUT_MAX
  const groups = brands.length >= ALPHABET_MIN ? groupByLetter(brands, locale) : null

  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', item: `/`, name: t(locale, 'navigation.home'), position: 1 },
        { '@type': 'ListItem', item: `/marques`, name: title, position: 2 }
      ]
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      itemListElement: brands.map((brand, index) => ({
        '@type': 'ListItem',
        item: { '@type': 'Brand', name: brand.name, url: `/marques/${brand.slug}` },
        position: index + 1
      })),
      name: title
    }
  ]

  const stats = [
    { icon: Tag, label: t(locale, brands.length > 1 ? 'brands.countOther' : 'brands.countOne', { count: brands.length }) },
    { icon: Package, label: t(locale, totalProducts > 1 ? 'brands.productsOther' : 'brands.productsOne', { count: totalProducts }) },
    ...(totalCategories > 0 ? [{ icon: LayoutGrid, label: `${totalCategories} ${t(locale, 'navigation.categories').toLowerCase()}` }] : [])
  ]

  const renderGrid = (items: BrandDirectoryItem[], headingLevel: 'h2' | 'h3' = 'h2') => (
    <ul
      className={
        wide ? 'grid grid-cols-1 gap-4 lg:gap-5' : 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5 2xl:grid-cols-4'
      }
      role="list"
    >
      {items.map((brand) => (
        <li className="min-w-0" key={String(brand.id)}>
          <BrandDirectoryCard brand={brand} headingLevel={headingLevel} locale={locale} variant={wide ? 'wide' : 'grid'} />
        </li>
      ))}
    </ul>
  )

  return (
    <main className="bg-[var(--color-background)] pb-8 lg:pb-12" id="main-content">
      <script dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} type="application/ld+json" />

      <header className="border-b border-[var(--color-border)] bg-white">
        <div className="container-catalog pb-6 pt-4 sm:pb-8 sm:pt-5 lg:pb-10">
          <Breadcrumbs items={[{ label: title }]} locale={locale} />

          <div className="mt-5 lg:mt-7">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-primary)]">{t(locale, 'brands.eyebrow')}</p>
            <h1 className="mt-2 text-3xl font-bold tracking-normal text-[var(--color-navy)] sm:text-4xl lg:text-[44px] lg:leading-[1.12]">{title}</h1>
            <p className="mt-3 max-w-[760px] text-base leading-7 text-[var(--color-text-muted)] sm:text-lg">{t(locale, 'brands.description')}</p>

            {brands.length > 0 ? (
              <ul className="mt-5 flex flex-wrap gap-2 sm:gap-3" role="list">
                {stats.map(({ icon: Icon, label }) => (
                  <li
                    className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 py-1.5 text-sm font-semibold text-[var(--color-navy)]"
                    key={label}
                  >
                    <Icon aria-hidden="true" className="h-4 w-4 text-[var(--color-primary)]" />
                    {label}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      </header>

      <div className="container-catalog">
        {groups ? (
          <nav
            aria-label={t(locale, 'brands.letterNav')}
            className="-mx-4 mt-6 border-b border-[var(--color-border)] bg-[var(--color-background)]/95 px-4 py-2 backdrop-blur sm:mx-0 sm:rounded-[var(--radius-md)] sm:border sm:bg-white/95"
          >
            <ul className="flex gap-1 overflow-x-auto" role="list">
              {groups.map(([letter]) => (
                <li key={letter}>
                  <a
                    className="inline-flex h-9 min-w-9 items-center justify-center rounded-[var(--radius-sm)] text-sm font-bold text-[var(--color-navy)] hover:bg-[var(--color-navy-soft)] focus-visible:bg-[var(--color-navy-soft)]"
                    href={`#lettre-${letter === '#' ? 'autres' : letter.toLowerCase()}`}
                  >
                    {letter}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}

        <section aria-label={title} className="mt-6 lg:mt-8">
          {brands.length === 0 ? (
            <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border)] bg-white px-6 py-12 text-center">
              <h2 className="text-lg font-bold text-[var(--color-navy)]">{t(locale, 'brands.emptyTitle')}</h2>
              <p className="mt-1.5 text-sm text-[var(--color-text-muted)]">{t(locale, 'brands.emptyDescription')}</p>
              <Link
                className="mt-5 inline-flex min-h-[var(--touch-target)] items-center rounded-[var(--radius-md)] bg-[var(--color-primary)] px-4 text-sm font-semibold text-white hover:bg-[#c70511]"
                href={`/boutique`}
              >
                {t(locale, 'brands.browseShop')}
              </Link>
            </div>
          ) : groups ? (
            <div className="space-y-8 lg:space-y-10">
              {groups.map(([letter, items]) => (
                <section
                  aria-label={t(locale, 'brands.letterGroup', { letter })}
                  className="scroll-mt-20"
                  id={`lettre-${letter === '#' ? 'autres' : letter.toLowerCase()}`}
                  key={letter}
                >
                  <h2 className="mb-3 flex items-center gap-3 text-xl font-bold text-[var(--color-navy)]">
                    {letter}
                    <span aria-hidden="true" className="h-px flex-1 bg-[var(--color-border)]" />
                  </h2>
                  {renderGrid(items, 'h3')}
                </section>
              ))}
            </div>
          ) : (
            renderGrid(brands)
          )}
        </section>

        <section className="mt-10 overflow-hidden rounded-[var(--radius-lg)] bg-[var(--color-navy)] px-6 py-8 text-white sm:px-8 lg:mt-14 lg:flex lg:items-center lg:justify-between lg:gap-8 lg:px-10 lg:py-10">
          <div>
            <h2 className="text-xl font-bold sm:text-2xl">{t(locale, 'brands.ctaTitle')}</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">{t(locale, 'brands.ctaDescription')}</p>
          </div>
          <div className="mt-5 flex flex-wrap gap-3 lg:mt-0 lg:shrink-0">
            <Link
              className="inline-flex min-h-[var(--touch-target)] items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-primary)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#c70511]"
              href={`/nos-categories`}
            >
              {t(locale, 'brands.ctaCategories')}
              <ArrowRight aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
            </Link>
            <Link
              className="inline-flex min-h-[var(--touch-target)] items-center rounded-[var(--radius-md)] border border-white/25 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              href={`/boutique`}
            >
              {t(locale, 'brands.browseShop')}
            </Link>
          </div>
        </section>
      </div>
    </main>
  )
}
