import { BRAND_NAME } from './brand'
import { commerceConfig } from './commerce'

/**
 * Centralized, code-level store profile for Amous BricoStar (ETS AMOUS D'ÉQUIPEMENT).
 *
 * Values entered in Payload (Configuration → Boutique / site-settings) take precedence
 * when they are valid; these values are the fallback. Only add information here that
 * the business has confirmed — never placeholders.
 */

export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'

export type OpeningHoursRule = {
  /** Days sharing the same time slots. */
  days: Weekday[]
  /** One or more slots in 24h "HH:MM" local time (Africa/Tunis), e.g. [{ opens: '08:00', closes: '12:30' }]. */
  slots: Array<{ opens: string; closes: string }>
}

export type StoreConfig = {
  /** Public trade name, shown everywhere on the site. */
  brandName: string
  /** Registered company name (legal/structured data only). */
  legalName: string
  description: string
  address: {
    /** Displayed as-is (spelling taken from the store banner). */
    lines: string[]
  }
  map: {
    /**
     * Exact store coordinates, confirmed on Google Maps (right-click the store pin → copy
     * the "lat, lng" pair). The embedded map and the "Itinéraire" button are only shown once
     * this is set: address-text geocoding was checked and does NOT locate the store
     * ("Route Menzel Chaker Km 4, Sfax" is read by Google as directions Menzel Chaker → Sfax).
     */
    coordinates?: { lat: number; lng: number }
    /**
     * Google Maps listing id ("cid") of the store. When set, links open the
     * listing itself (name, photos, reviews) instead of a bare pin.
     */
    placeCid?: string
  }
  /** Public phone numbers, in display order. */
  phones: string[]
  /** The single number shown on the contact page (also used in its SEO data). */
  contactPhone: string
  /** Only set once the number is confirmed as an active WhatsApp line. */
  whatsappNumber?: string
  /** Only set once the address is confirmed as monitored. */
  email?: string
  /** Leave empty until the real opening hours are confirmed. Nothing is displayed or computed otherwise. */
  openingHours: OpeningHoursRule[]
  timezone: string
}

export const storeConfig: StoreConfig = {
  address: {
    lines: ['Route Manzel Cheker, KM 4', 'Sfax, Tunisie']
  },
  brandName: BRAND_NAME,
  description: "Quincaillerie générale, outillage électrique, consommables et équipements professionnels à Sfax.",
  email: undefined,
  legalName: "ETS AMOUS D'ÉQUIPEMENT",
  map: {
    // "quincaillerie amous" listing, QP36+9RJ Route Manzel Chaker, Sfax (checked 2026-12-10).
    coordinates: { lat: 34.7534526, lng: 10.7120236 },
    placeCid: '17913148349060189081'
  },
  openingHours: [],
  phones: ['+216 97 230 340', '+216 21 028 038'],
  contactPhone: '+216 21 028 038',
  timezone: commerceConfig.timezone,
  // Same line the site header already advertises as WhatsApp.
  whatsappNumber: '+216 21 028 038'
}
