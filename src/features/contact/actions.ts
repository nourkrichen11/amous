'use server'

import { storeConfig } from '@/config/store'
import { getSiteSettings } from '@/features/catalogue/data'
import { siteLocale } from '@/i18n/config'
import { getClientIp } from '@/lib/security/getClientIp'
import { checkRateLimit } from '@/lib/security/rateLimit'
import { RATE_LIMIT_MESSAGE } from '@/lib/security/rateLimitResponse'

import { submitContactMessage } from './service'
import { HONEYPOT_FIELD, parseContactForm, type ContactFieldErrors } from './validation'

export type ContactFormValues = Record<'email' | 'message' | 'name' | 'orderNumber' | 'phone' | 'subject', string>

export type ContactFormState = {
  fieldErrors?: ContactFieldErrors
  message?: string
  ok?: boolean
  /** Changes on every reply so the client can remount (and reset) the form fields. */
  replyId?: number
  /** Echoed back on errors so React's automatic form reset doesn't wipe what the customer typed. */
  values?: ContactFormValues
}

const SUCCESS_MESSAGE = 'Merci ! Votre message a bien été envoyé. Nous vous répondrons dans les meilleurs délais.'

function getValue(formData: FormData, key: string) {
  const value = formData.get(key)
  return typeof value === 'string' ? value : ''
}

export async function submitContactAction(previous: ContactFormState, formData: FormData): Promise<ContactFormState> {
  const replyId = (previous.replyId ?? 0) + 1
  return { ...(await handleSubmission(formData)), replyId }
}

async function handleSubmission(formData: FormData): Promise<ContactFormState> {
  // Bots that fill every input get the normal success reply, so they learn nothing.
  if (getValue(formData, HONEYPOT_FIELD)) {
    return { message: SUCCESS_MESSAGE, ok: true }
  }

  const values: ContactFormValues = {
    email: getValue(formData, 'email'),
    message: getValue(formData, 'message'),
    name: getValue(formData, 'name'),
    orderNumber: getValue(formData, 'orderNumber'),
    phone: getValue(formData, 'phone'),
    subject: getValue(formData, 'subject')
  }
  const parsed = parseContactForm({ ...values, subject: values.subject as never })

  if (!parsed.ok) {
    return { fieldErrors: parsed.fieldErrors, message: 'Merci de corriger les champs indiqués.', values }
  }

  const ip = await getClientIp()
  if (!checkRateLimit('contact', ip).allowed) {
    return { message: RATE_LIMIT_MESSAGE, values }
  }

  try {
    const settings = await getSiteSettings(siteLocale)
    await submitContactMessage(parsed.data, { storeEmail: settings.email, storeName: storeConfig.legalName })
  } catch (error) {
    console.error('Contact form submission failed', error)
    return { message: "Votre message n'a pas pu être envoyé. Merci de réessayer ou de nous appeler.", values }
  }

  return { message: SUCCESS_MESSAGE, ok: true }
}
