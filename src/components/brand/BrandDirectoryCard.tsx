import { ArrowRight } from 'lucide-react'
import Link from 'next/link'

import { BrandLogo } from '@/components/brand/BrandLogo'
import type { BrandDirectoryItem } from '@/features/catalogue/types'
import type { Locale } from '@/i18n/config'
import { t } from '@/i18n/config'
import { cn } from '@/lib/utils/cn'

type BrandDirectoryCardProps = {
  brand: BrandDirectoryItem
  /** h3 when the card sits under a section heading (A–Z groups). */
  headingLevel?: 'h2' | 'h3'
  locale: Locale
  /** `wide` lays the card out horizontally; used when only a few brands are listed. */
  variant?: 'grid' | 'wide'
}

const MAX_CATEGORIES = { grid: 3, wide: 5 } as const

export function BrandDirectoryCard({ brand, headingLevel: Heading = 'h2', locale, variant = 'grid' }: BrandDirectoryCardProps) {
  const href = `/marques/${encodeURIComponent(brand.slug)}`
  const categories = brand.topCategories.slice(0, MAX_CATEGORIES[variant])
  const wide = variant === 'wide'
  const productCountLabel = t(locale, brand.productCount > 1 ? 'brands.productsOther' : 'brands.productsOne', { count: brand.productCount })

  return (
    <article
      className={cn(
        'group relative flex h-full overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white shadow-[var(--shadow-subtle)] transition-[border-color,box-shadow] duration-200 focus-within:border-[var(--color-focus)] hover:border-slate-300 hover:shadow-[var(--shadow-hover)]',
        wide ? 'flex-col md:flex-row' : 'flex-col'
      )}
    >
      <div
        className={cn(
          'relative flex shrink-0 items-center justify-center bg-[var(--color-image-well)] px-6',
          wide ? 'h-40 md:h-auto md:w-[300px] lg:w-[360px]' : 'h-32 sm:h-36'
        )}
      >
        <BrandLogo
          brand={brand}
          className={cn('w-full transition-transform duration-300 group-hover:scale-[1.03]', wide ? 'h-20 max-w-[220px] md:h-24' : 'h-14 max-w-[160px] sm:h-16')}
          decorative
          locale={locale}
          sizes={wide ? '240px' : '160px'}
          textClassName={wide ? 'text-3xl md:text-4xl' : 'text-xl sm:text-2xl'}
        />
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-[var(--color-primary)] opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
      </div>

      <div className={cn('flex min-w-0 flex-1 flex-col', wide ? 'p-5 sm:p-6 lg:p-8' : 'p-4 sm:p-5')}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <Heading className={cn('min-w-0 font-bold leading-tight text-[var(--color-navy)]', wide ? 'text-2xl sm:text-[1.75rem]' : 'text-lg')}>
            <Link
              aria-label={t(locale, 'brands.visitBrand', { name: brand.name })}
              className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline"
              href={href}
            >
              {brand.name}
            </Link>
          </Heading>
          {brand.productCount > 0 ? (
            <span className="inline-flex shrink-0 items-center rounded-full bg-[var(--color-navy-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-navy)]">
              {productCountLabel}
            </span>
          ) : null}
        </div>

        {brand.description ? (
          <p className={cn('mt-2 text-sm leading-relaxed text-[var(--color-text-muted)]', wide ? 'max-w-2xl sm:text-[15px]' : 'line-clamp-2')}>{brand.description}</p>
        ) : null}

        {categories.length > 0 ? (
          <div className={cn(wide ? 'mt-5' : 'mt-4')}>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">{t(locale, 'brands.mainCategories')}</p>
            {/* Raised above the card's stretched link so each chip stays individually clickable. */}
            <ul className="relative z-10 mt-2 flex flex-wrap gap-1.5" role="list">
              {categories.map((category) => (
                <li key={category.slug}>
                  <Link
                    aria-label={t(locale, 'brands.productsIn', { category: category.name, count: category.productCount })}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-white px-3 text-[13px] font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-navy)] hover:text-[var(--color-navy)] focus-visible:border-[var(--color-focus)]"
                    href={`/c/${encodeURIComponent(category.slug)}?brand=${encodeURIComponent(brand.slug)}`}
                  >
                    {category.name}
                    <span className="text-xs text-[var(--color-text-muted)]">{category.productCount}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <span
          aria-hidden="true"
          className={cn(
            'mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-semibold text-[var(--color-primary)]',
            wide && 'self-start'
          )}
        >
          {t(locale, 'brands.viewProducts')}
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" />
        </span>
      </div>
    </article>
  )
}
