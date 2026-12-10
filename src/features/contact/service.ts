import { storeConfig } from '@/config/store'
import { getEmailAdapter } from '@/lib/email'
import { getPublicEmail } from '@/lib/contact'
import { getPublicSiteUrl, getServerEnv } from '@/lib/env'
import { getPayloadClient } from '@/lib/payload/getPayload'

import { buildCustomerConfirmation, buildStaffNotification } from './emails'
import type { ContactMessageInput } from './validation'

/** Where staff notifications go: CONTACT_INBOX_EMAIL, else the store's public e-mail. */
export function resolveContactInbox(storeEmail?: string): string | undefined {
  return getServerEnv().CONTACT_INBOX_EMAIL ?? getPublicEmail(storeEmail) ?? getPublicEmail(storeConfig.email)
}

/**
 * Saves the message first (the admin list is the source of truth), then sends
 * e-mails best-effort: a mail failure is logged but never loses the message or
 * shows the customer an error.
 */
export async function submitContactMessage(input: ContactMessageInput, options: { storeEmail?: string; storeName: string }) {
  const payload = await getPayloadClient()

  const doc = await payload.create({
    collection: 'contact-messages',
    data: {
      email: input.email,
      message: input.message,
      name: input.name,
      orderNumber: input.orderNumber,
      phone: input.phone,
      status: 'new',
      subject: input.subject
    },
    overrideAccess: true
  })

  const adapter = getEmailAdapter()
  const inbox = resolveContactInbox(options.storeEmail)
  const sends: Array<Promise<void>> = []

  if (inbox) {
    sends.push(adapter.send(buildStaffNotification(input, { adminUrl: `${getPublicSiteUrl()}/admin/collections/contact-messages/${doc.id}`, to: inbox })))
  }

  if (input.email) {
    sends.push(adapter.send(buildCustomerConfirmation({ ...input, email: input.email }, options.storeName)))
  }

  const results = await Promise.allSettled(sends)
  results.forEach((result) => {
    if (result.status === 'rejected') {
      payload.logger.error({ err: result.reason, msg: `Contact message ${doc.id}: e-mail delivery failed` })
    }
  })

  return { id: doc.id }
}
