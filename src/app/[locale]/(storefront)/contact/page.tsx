import { ChevronRight, Clock, ExternalLink, Mail, MapPin, MessageCircle, Navigation, Phone } from 'lucide-react'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import { ContactForm } from '@/components/contact/ContactForm'
import { StoreOpenStatus } from '@/components/layout/footer/StoreOpenStatus'
import { Breadcrumbs } from '@/components/navigation/Breadcrumbs'
import { storeConfig } from '@/config/store'
import { getSiteSettings } from '@/features/catalogue/data'
import { buildLocalBusinessJsonLd } from '@/features/contact/structuredData'
import { getStoreProfile } from '@/features/store/profile'
import { t } from '@/i18n/config'
import { getPublicSiteUrl } from '@/lib/env'
import { resolveLocaleFromParams } from '@/lib/locale/resolveLocale'

type ContactPageProps = {
  params: Promise<{ locale: string }>
}

export const revalidate = 3600

export async function generateMetadata({ params }: ContactPageProps): Promise<Metadata> {
  const locale = await resolveLocaleFromParams(params)
  const title = t(locale, 'contact.metaTitle')
  const description = t(locale, 'contact.metaDescription')

  return {
    alternates: { canonical: '/contact' },
    description,
    openGraph: { description, title },
    title
  }
}

function QuickCard({
  accent = 'primary',
  external,
  hint,
  href,
  icon,
  label,
  value,
  valueDir
}: {
  accent?: 'primary' | 'whatsapp' | 'navy'
  external?: boolean
  hint?: string
  href: string
  icon: ReactNode
  label: string
  value: string
  valueDir?: 'ltr'
}) {
  const iconTone = {
    navy: 'bg-[var(--color-navy-soft)] text-[var(--color-navy)] group-hover:bg-[var(--color-navy)] group-hover:text-white',
    primary: 'bg-[#fde8ea] text-[var(--color-primary)] group-hover:bg-[var(--color-primary)] group-hover:text-white',
    whatsapp: 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-500 group-hover:text-white'
  }[accent]

  return (
    <a
      className="group flex h-full items-center gap-3.5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white p-3.5 transition hover:-translate-y-0.5 hover:border-[var(--color-navy)]/30 hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)] sm:gap-4 sm:p-5"
      href={href}
      {...(external ? { rel: 'noopener noreferrer', target: '_blank' } : {})}
    >
      <span aria-hidden="true" className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors sm:h-12 sm:w-12 ${iconTone}`}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-bold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">{label}</span>
        <span className="mt-0.5 block text-base font-bold leading-snug text-[var(--color-navy)] tabular-nums [overflow-wrap:anywhere]" dir={valueDir}>
          {value}
        </span>
        {hint ? <span className="mt-0.5 block text-sm text-[var(--color-text-muted)]">{hint}</span> : null}
      </span>
      <ChevronRight aria-hidden="true" className="shrink-0 text-[var(--color-text-muted)] transition-transform group-hover:translate-x-0.5 rtl:rotate-180" size={18} />
      {external ? <span className="sr-only"> (nouvel onglet)</span> : null}
    </a>
  )
}

export default async function ContactPage({ params }: ContactPageProps) {
  const locale = await resolveLocaleFromParams(params)
  const settings = await getSiteSettings(locale)
  const profile = getStoreProfile(settings)
  // The contact page shows a single number (storeConfig.contactPhone).
  const store = { ...profile, phones: profile.contactPhone ? [profile.contactPhone] : [] }
  const siteUrl = getPublicSiteUrl().replace(/\/$/, '')
  const title = t(locale, 'contact.title')

  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', item: `${siteUrl}/`, name: t(locale, 'navigation.home'), position: 1 },
        { '@type': 'ListItem', item: `${siteUrl}/contact`, name: title, position: 2 }
      ]
    },
    buildLocalBusinessJsonLd(store, siteUrl, storeConfig.map.coordinates)
  ]

  return (
    <main className="bg-[var(--color-background)] pb-8 lg:pb-12" id="main-content">
      <script dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replaceAll('<', '\\u003c') }} type="application/ld+json" />

      <div className="container-catalog pt-4 sm:pt-5">
        <Breadcrumbs items={[{ label: title }]} locale={locale} />
        <h1 className="mt-3 text-2xl font-bold text-[var(--color-navy)] sm:text-3xl">{title}</h1>

        <section aria-labelledby="contact-quick-title" className="mt-5">
          <h2 className="sr-only" id="contact-quick-title">
            {t(locale, 'contact.quickTitle')}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4 [&>li]:min-w-0" role="list">
            {store.phones.map((phone) => (
              <li key={phone.href}>
                <QuickCard
                  hint={t(locale, 'contact.callHint')}
                  href={phone.href}
                  icon={<Phone size={20} />}
                  label={t(locale, 'contact.call')}
                  value={phone.display}
                  valueDir="ltr"
                />
              </li>
            ))}
            {store.whatsappNumber ? (
              <li>
                <QuickCard
                  accent="whatsapp"
                  external
                  hint={t(locale, 'contact.whatsappHint')}
                  href={`https://wa.me/${store.whatsappNumber}`}
                  icon={<MessageCircle size={20} />}
                  label={t(locale, 'contact.whatsapp')}
                  value={t(locale, 'contact.whatsappValue')}
                />
              </li>
            ) : null}
            {store.mapPlaceUrl ? (
              <li>
                <QuickCard
                  accent="navy"
                  external
                  hint={t(locale, 'contact.openMaps')}
                  href={store.mapPlaceUrl}
                  icon={<MapPin size={20} />}
                  label={t(locale, 'contact.findUs')}
                  value={store.addressLines.join(', ')}
                />
              </li>
            ) : null}
            {store.email ? (
              <li>
                <QuickCard href={`mailto:${store.email}`} icon={<Mail size={20} />} label={t(locale, 'contact.email')} value={store.email} valueDir="ltr" />
              </li>
            ) : null}
          </ul>
        </section>

        <div className="mt-6 grid gap-6 lg:mt-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start lg:gap-8">
          <section aria-labelledby="contact-form-title" className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white p-5 sm:p-7 lg:p-8">
            <h2 className="text-xl font-bold text-[var(--color-navy)] sm:text-2xl" id="contact-form-title">
              {t(locale, 'contact.formTitle')}
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-[var(--color-text-muted)]">{t(locale, 'contact.formDescription')}</p>
            <div className="relative mt-6">
              <ContactForm />
            </div>
          </section>

          <aside aria-labelledby="contact-store-title" className="grid gap-6 lg:sticky lg:top-24">
            <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white p-5 sm:p-6">
              <h2 className="text-lg font-bold text-[var(--color-navy)]" id="contact-store-title">
                {t(locale, 'contact.storeTitle')}
              </h2>
              <address className="mt-4 flex items-start gap-3 text-sm not-italic leading-relaxed text-[var(--color-text-muted)]">
                <MapPin aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--color-primary)]" size={18} />
                <span>
                  <span className="block font-semibold text-[var(--color-navy)]">{store.legalName}</span>
                  {store.addressLines.map((line) => (
                    <span className="block" key={line}>
                      {line}
                    </span>
                  ))}
                </span>
              </address>

              {store.mapEmbedUrl ? (
                <div className="mt-4 overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)]">
                  <iframe
                    className="block aspect-[4/3] w-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    src={store.mapEmbedUrl}
                    title={`Carte : emplacement de ${store.legalName}, ${store.addressLines.join(', ')}`}
                  />
                </div>
              ) : null}

              <div className="mt-4">
                {store.directionsUrl ? (
                  <a
                    className="flex min-h-[var(--touch-target)] w-full items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-navy)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-navy-strong)]"
                    href={store.directionsUrl}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    <Navigation aria-hidden="true" size={16} />
                    {t(locale, 'contact.directions')}
                    <span className="sr-only"> (ouvre Google Maps dans un nouvel onglet)</span>
                    <ExternalLink aria-hidden="true" className="opacity-60" size={14} />
                  </a>
                ) : null}
              </div>
            </section>

            <section aria-labelledby="contact-hours-title" className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--color-navy)]" id="contact-hours-title">
                  <Clock aria-hidden="true" className="text-[var(--color-primary)]" size={18} />
                  {t(locale, 'contact.hoursTitle')}
                </h2>
                {store.hasOpeningHours ? <StoreOpenStatus rules={store.openingRules} timeZone={store.timezone} tone="light" /> : null}
              </div>
              {store.openingHours.length > 0 ? (
                <dl className="mt-4 grid gap-2.5 text-sm">
                  {store.openingHours.map((row) => (
                    <div className="flex items-baseline justify-between gap-4 border-b border-[var(--color-border)] pb-2.5 last:border-0 last:pb-0" key={row.label}>
                      <dt className="font-medium text-[var(--color-navy)]">{row.label}</dt>
                      <dd className={`text-end tabular-nums ${row.closed ? 'text-[var(--color-text-muted)]' : 'text-[var(--color-text)]'}`}>{row.hours}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="mt-3 text-sm leading-relaxed text-[var(--color-text-muted)]">{t(locale, 'contact.hoursUnknown')}</p>
              )}
            </section>
          </aside>
        </div>
      </div>
    </main>
  )
}
