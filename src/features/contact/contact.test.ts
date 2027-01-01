import { describe, expect, it } from 'vitest'

import type { StoreProfile } from '@/features/store/profile'

import { buildCustomerConfirmation, buildStaffNotification } from './emails'
import { buildLocalBusinessJsonLd } from './structuredData'
import { parseContactForm, type ContactMessageInput } from './validation'

const validRaw = {
  email: '',
  message: 'Bonjour, avez-vous des perceuses Bosch en stock ?',
  name: 'Sami Ben Ali',
  orderNumber: '',
  phone: '97 230 340',
  subject: 'product'
} as unknown as Record<keyof ContactMessageInput, string>

describe('parseContactForm', () => {
  it('accepts a valid message and normalizes the phone', () => {
    const result = parseContactForm(validRaw)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.phone).toBe('+21697230340')
      expect(result.data.email).toBeUndefined()
    }
  })

  it('reports one French error per invalid field', () => {
    const result = parseContactForm({ ...validRaw, email: 'pas-un-email', message: 'court', name: '', phone: '123', subject: 'nope' })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(Object.keys(result.fieldErrors).sort()).toEqual(['email', 'message', 'name', 'phone', 'subject'])
      expect(result.fieldErrors.phone).toMatch(/invalide/)
    }
  })

  it('keeps the order number only for order/return subjects', () => {
    const product = parseContactForm({ ...validRaw, orderNumber: 'AM-1' })
    const order = parseContactForm({ ...validRaw, orderNumber: 'AM-1', subject: 'order' } as typeof validRaw)
    expect(product.ok && product.data.orderNumber).toBeUndefined()
    expect(order.ok && order.data.orderNumber).toBe('AM-1')
  })
})

describe('contact e-mails', () => {
  const input: ContactMessageInput = {
    email: 'client@gmail.com',
    message: 'Ligne 1\n<script>alert(1)</script>',
    name: 'Ali <b>',
    phone: '+21697230340',
    subject: 'quote'
  }

  it('escapes customer content in the staff notification', () => {
    const mail = buildStaffNotification(input, { adminUrl: 'https://amous.tn/admin/collections/contact-messages/5', to: 'shop@amous.tn' })
    expect(mail.to).toBe('shop@amous.tn')
    expect(mail.subject).toBe('[Contact] Devis professionnel — Ali <b>')
    expect(mail.html).not.toContain('<script>')
    expect(mail.html).toContain('&lt;script&gt;')
    expect(mail.html).toContain('Ligne 1<br>')
    expect(mail.text).toContain('+216 97 230 340')
  })

  it('removes line breaks from the subject header', () => {
    const mail = buildStaffNotification({ ...input, name: 'Ali\r\nBcc: x@y.z' }, { to: 'shop@amous.tn' })
    expect(mail.subject).not.toMatch(/[\r\n]/)
  })

  it('sends the confirmation to the customer', () => {
    const mail = buildCustomerConfirmation({ ...input, email: 'client@gmail.com' }, 'Amous BricoStar')
    expect(mail.to).toBe('client@gmail.com')
    expect(mail.html).toContain('Ali &lt;b&gt;')
  })
})

describe('buildLocalBusinessJsonLd', () => {
  const store: StoreProfile = {
    addressLines: ['Route Manzel Cheker, KM 4', 'Sfax, Tunisie'],
    brandName: 'Amous BricoStar',
    description: 'Quincaillerie',
    hasOpeningHours: false,
    legalName: 'Amous BricoStar',
    openingHours: [],
    openingRules: [],
    phones: [{ display: '+216 97 230 340', href: 'tel:+21697230340' }],
    socialLinks: [],
    timezone: 'Africa/Tunis'
  }

  it('omits unconfirmed hours, geo and e-mail', () => {
    const data = buildLocalBusinessJsonLd(store, 'https://amous.tn')
    expect(data.telephone).toBe('+21697230340')
    expect(data.address.streetAddress).toBe('Route Manzel Cheker, KM 4')
    expect(data.openingHoursSpecification).toBeUndefined()
    expect(data.geo).toBeUndefined()
    expect(data.email).toBeUndefined()
  })

  it('emits opening hours once configured', () => {
    const data = buildLocalBusinessJsonLd(
      { ...store, hasOpeningHours: true, openingRules: [{ days: ['mon', 'tue'], slots: [{ closes: '18:00', opens: '08:00' }] }] },
      'https://amous.tn'
    )
    expect(data.openingHoursSpecification).toEqual([{ '@type': 'OpeningHoursSpecification', closes: '18:00', dayOfWeek: ['Monday', 'Tuesday'], opens: '08:00' }])
  })
})
