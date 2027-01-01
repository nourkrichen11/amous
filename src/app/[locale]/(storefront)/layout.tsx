import type { ReactNode } from 'react'

import { Footer } from '@/components/layout/Footer'
import { AnnouncementBar } from '@/components/layout/AnnouncementBar'
import { Header } from '@/components/layout/Header'
import { getAllParentCategories, getSiteSettings } from '@/features/catalogue/data'
import { getHeader } from '@/features/homepage/data'
import { resolveLocaleFromParams } from '@/lib/locale/resolveLocale'

type StorefrontLayoutProps = {
  children: ReactNode
  params: Promise<{ locale: string }>
}

export default async function StorefrontLayout({ children, params }: StorefrontLayoutProps) {
  const locale = await resolveLocaleFromParams(params)
  const [settings, header, categories] = await Promise.all([getSiteSettings(locale), getHeader(locale), getAllParentCategories(locale)])

  return (
    <>
      <a className="skip-link" href="#main-content">
        Aller au contenu
      </a>
      <AnnouncementBar text={header.announcementText} />
      <Header categories={categories} data={header} locale={locale} />
      {children}
      <Footer locale={locale} settings={settings} />
    </>
  )
}
