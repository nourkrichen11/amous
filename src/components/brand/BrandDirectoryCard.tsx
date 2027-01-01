import Link from 'next/link'

import { BrandLogo } from '@/components/brand/BrandLogo'
import type { BrandDirectoryItem } from '@/features/catalogue/types'
import type { Locale } from '@/i18n/config'
import { t } from '@/i18n/config'

type BrandDirectoryCardProps = {
  brand: BrandDirectoryItem
  locale: Locale
}

/** Compact brand tile for the /marques directory: logo, name, number of references. */
export function BrandDirectoryCard({ brand, locale }: BrandDirectoryCardProps) {
  const references = t(locale, brand.productCount > 1 ? 'brands.referencesOther' : 'brands.referencesOne', { count: brand.productCount })

  return (
    <Link
      aria-label={`${brand.name} — ${references}`}
      className="group flex h-full flex-col items-center rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white px-3 pb-4 pt-5 text-center transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[var(--shadow-hover)] focus-visible:border-[var(--color-focus)] sm:px-4"
      href={`/marques/${encodeURIComponent(brand.slug)}`}
    >
      <span className="flex h-14 w-full items-center justify-center">
        <BrandLogo
          brand={brand}
          className="h-12 w-full max-w-[180px]"
          decorative
          locale={locale}
          sizes="180px"
          textClassName="text-lg sm:text-xl"
        />
      </span>
      <span className="mt-3 w-full truncate text-[15px] font-bold uppercase tracking-wide text-[var(--color-navy-strong)]" title={brand.name}>
        {brand.name}
      </span>
      <span className="mt-1 text-sm text-[var(--color-text-muted)]">{references}</span>
    </Link>
  )
}
