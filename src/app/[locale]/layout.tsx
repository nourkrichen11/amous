import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { getDirection, siteLocale, type Locale } from '@/i18n/config'
import { getSiteSettings } from '@/features/catalogue/data'
import { resolveLocaleFromParams } from '@/lib/locale/resolveLocale'

type LocaleLayoutProps = {
  children: ReactNode
  params: Promise<{ locale: string }>
}

// Declaring the locale lets Next.js treat pages under [locale] as static/ISR
// (honouring their `revalidate` exports) instead of rendering every request.
// Only French is served; any other segment 404s (see LocaleLayout).
export function generateStaticParams() {
  return [{ locale: siteLocale }]
}

export async function generateMetadata({ params }: LocaleLayoutProps): Promise<Metadata> {
  const locale = await resolveLocaleFromParams(params)
  const settings = await getSiteSettings(locale)

  return {
    alternates: {
      canonical: `/`
    },
    description: settings.defaultSeoDescription || 'Amous BricoStar, boutique de quincaillerie et bricolage.',
    title: {
      default: settings.defaultSeoTitle || settings.siteName,
      template: `%s | ${settings.siteName}`
    }
  }
}

export default async function LocaleLayout({ children, params }: LocaleLayoutProps) {
  const locale = await resolveLocaleFromParams(params)

  if (locale !== siteLocale) {
    notFound()
  }

  const normalizedLocale: Locale = locale

  return <div dir={getDirection(normalizedLocale)} lang={normalizedLocale}>{children}</div>
}
