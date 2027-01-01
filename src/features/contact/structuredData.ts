import { BRAND_LOGO_PNG } from '@/config/brand'
import type { Weekday } from '@/config/store'
import type { StoreProfile } from '@/features/store/profile'

const SCHEMA_DAYS: Record<Weekday, string> = {
  fri: 'Friday',
  mon: 'Monday',
  sat: 'Saturday',
  sun: 'Sunday',
  thu: 'Thursday',
  tue: 'Tuesday',
  wed: 'Wednesday'
}

/**
 * schema.org `HardwareStore` (a LocalBusiness) for the contact page. Only
 * confirmed values are emitted: hours, geo and e-mail are omitted until set.
 */
export function buildLocalBusinessJsonLd(store: StoreProfile, siteUrl: string, coordinates?: { lat: number; lng: number }) {
  const [streetAddress, ...rest] = store.addressLines

  return {
    '@context': 'https://schema.org',
    '@type': 'HardwareStore',
    address: {
      '@type': 'PostalAddress',
      addressCountry: 'TN',
      addressLocality: rest.join(', ') || undefined,
      streetAddress
    },
    description: store.description,
    email: store.email,
    geo: coordinates ? { '@type': 'GeoCoordinates', latitude: coordinates.lat, longitude: coordinates.lng } : undefined,
    legalName: store.legalName,
    logo: `${siteUrl.replace(/\/$/, '')}${BRAND_LOGO_PNG}`,
    name: store.brandName,
    openingHoursSpecification: store.hasOpeningHours
      ? store.openingRules.flatMap((rule) =>
          rule.slots.map((slot) => ({
            '@type': 'OpeningHoursSpecification',
            closes: slot.closes,
            dayOfWeek: rule.days.map((day) => SCHEMA_DAYS[day]),
            opens: slot.opens
          }))
        )
      : undefined,
    sameAs: store.socialLinks.length > 0 ? store.socialLinks.map((link) => link.url) : undefined,
    telephone: store.phones[0]?.href.replace('tel:', ''),
    url: `${siteUrl}/contact`
  }
}
