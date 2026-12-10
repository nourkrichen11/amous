import { Clock, ExternalLink, Mail, MapPin, MessageCircle, Navigation, Phone } from 'lucide-react'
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
  value
}: {
  accent?: 'primary' | 'whatsapp'
  external?: boolean
  hint?: string
  href: string
  icon: ReactNode
  label: string
  value?: string
}) {
  return (
    <a
      className="group flex min-h-[88px] items-center gap-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white p-4 transition hover:-translate-y-0.5 hover:border-[var(--color-navy)]/30 hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)] sm:p-5"
      href={href}
      {...(external ? { rel: 'noopener noreferrer', target: '_blank' } : {})}
    >
      <span
        aria-hidden="true"
        className={
          accent === 'whatsapp'
            ? 'inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 transition-colors group-hover:bg-emerald-500 group-hover:text-white'
            : 'inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#fde8ea] text-[var(--color-primary)] transition-colors group-hover:bg-[var(--color-primary)] group-hover:text-white'
        }
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-bold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">{label}</span>
        {value ? (
          <span className="mt-0.5 block break-all text-base font-bold text-[var(--color-navy)] tabular-nums" dir="ltr">
            {value}
          </span>
        ) : null}
        {hint ? <span className="mt-0.5 block text-sm text-[var(--color-text-muted)]">{hint}</span> : null}
      </span>
      {external ? <span className="sr-only"> (nouvel onglet)</span> : null}
    </a>
  )
}

export default async function ContactPage({ params }: ContactPageProps) {
  const locale = await resolveLocaleFromParams(params)
  const settings = await getSiteSettings(locale)
  const store = getStoreProfile(settings)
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

      <header className="border-b border-[var(--color-border)] bg-white">
        <div className="container-catalog pb-6 pt-4 sm:pb-8 sm:pt-5 lg:pb-10">
          <Breadcrumbs items={[{ label: title }]} locale={locale} />
          <div className="mt-5 lg:mt-7">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-primary)]">{t(locale, 'contact.eyebrow')}</p>
            <h1 className="mt-2 text-3xl font-bold tracking-normal text-[var(--color-navy)] sm:text-4xl lg:text-[44px] lg:leading-[1.12]">{title}</h1>
            <p className="mt-3 max-w-[760px] text-base leading-7 text-[var(--color-text-muted)] sm:text-lg">{t(locale, 'contact.description')}</p>
          </div>
        </div>
      </header>

      <div className="container-catalog">
        <section aria-labelledby="contact-quick-title" className="mt-6 lg:mt-8">
          <h2 className="sr-only" id="contact-quick-title">
            {t(locale, 'contact.quickTitle')}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4" role="list">
            {store.whatsappNumber ? (
              <li>
                <QuickCard
                  accent="whatsapp"
                  external
                  hint={t(locale, 'contact.whatsappHint')}
                  href={`https://wa.me/${store.whatsappNumber}`}
                  icon={<MessageCircle size={22} />}
                  label={t(locale, 'contact.whatsapp')}
                />
              </li>
            ) : null}
            {store.phones.map((phone) => (
              <li key={phone.href}>
                <QuickCard href={phone.href} icon={<Phone size={22} />} label={t(locale, 'contact.call')} value={phone.display} />
              </li>
            ))}
            {store.email ? (
              <li>
                <QuickCard href={`mailto:${store.email}`} icon={<Mail size={22} />} label={t(locale, 'contact.email')} value={store.email} />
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

              {store.directionsUrl ? (
                <a
                  className="mt-4 inline-flex min-h-[var(--touch-target)] items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] px-4 text-sm font-semibold text-[var(--color-navy)] transition-colors hover:border-[var(--color-navy)]/40 hover:bg-[var(--color-navy-soft)]"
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
