import { z } from 'zod'

import { normalizePhone } from '@/lib/phone'

import { CONTACT_SUBJECT_VALUES, SUBJECTS_WITH_ORDER_NUMBER, type ContactSubject } from './subjects'

export const CONTACT_MESSAGE_MAX = 2000

/** Name of the hidden honeypot input. Humans never see or fill it. */
export const HONEYPOT_FIELD = 'website'

export type ContactMessageInput = {
  name: string
  phone: string
  email?: string
  subject: ContactSubject
  orderNumber?: string
  message: string
}

export type ContactFieldErrors = Partial<Record<keyof ContactMessageInput, string>>

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || undefined)

const contactSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .refine((value) => value === '' || z.string().email().safeParse(value).success, 'Adresse e-mail invalide.')
    .transform((value) => value || undefined),
  message: z
    .string()
    .trim()
    .min(10, 'Votre message doit contenir au moins 10 caractères.')
    .max(CONTACT_MESSAGE_MAX, `Votre message ne doit pas dépasser ${CONTACT_MESSAGE_MAX} caractères.`),
  name: z.string().trim().min(2, 'Indiquez votre nom.').max(80, 'Nom trop long.'),
  orderNumber: optionalText(40),
  phone: z
    .string()
    .trim()
    .min(1, 'Indiquez votre numéro de téléphone.')
    .transform((value, ctx) => {
      const normalized = normalizePhone(value)
      if (!normalized) {
        ctx.addIssue({ code: 'custom', message: 'Numéro de téléphone invalide (ex. 97 230 340).' })
        return z.NEVER
      }
      return normalized
    }),
  subject: z.enum(CONTACT_SUBJECT_VALUES, { message: 'Choisissez un sujet.' })
})

export function parseContactForm(
  raw: Record<keyof ContactMessageInput, string>
): { ok: true; data: ContactMessageInput } | { ok: false; fieldErrors: ContactFieldErrors } {
  const result = contactSchema.safeParse(raw)

  if (!result.success) {
    const fieldErrors: ContactFieldErrors = {}
    result.error.issues.forEach((issue) => {
      const key = issue.path[0] as keyof ContactMessageInput
      fieldErrors[key] ??= issue.message
    })
    return { fieldErrors, ok: false }
  }

  const data = result.data
  return {
    data: { ...data, orderNumber: SUBJECTS_WITH_ORDER_NUMBER.includes(data.subject) ? data.orderNumber : undefined },
    ok: true
  }
}
