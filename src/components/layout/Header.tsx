import type { CategoryItem } from '@/features/catalogue/types'
import type { HeaderData } from '@/features/homepage/types'
import type { Locale } from '@/i18n/config'

import { HeaderShell, type HeaderCategory } from './HeaderShell'

type HeaderProps = {
  categories?: CategoryItem[]
  data: HeaderData
  locale: Locale
}

/** Only what the categories dropdown needs is sent to the client; empty categories are left out. */
function toHeaderCategories(categories: CategoryItem[]): HeaderCategory[] {
  return categories
    .filter((category) => category.productCount !== 0)
    .map((category) => ({
      children: (category.children ?? []).map((child) => ({ name: child.name, slug: child.slug })),
      name: category.name,
      productCount: category.productCount,
      slug: category.slug
    }))
}

export function Header({ categories = [], data, locale }: HeaderProps) {
  return <HeaderShell categories={toHeaderCategories(categories)} data={data} locale={locale} />
}
