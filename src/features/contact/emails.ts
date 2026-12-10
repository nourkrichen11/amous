import type { EmailMessage } from '@/lib/email'
import { formatPhoneForDisplay } from '@/lib/phone'

import { getContactSubjectLabel } from './subjects'
import type { ContactMessageInput } from './validation'

function escapeHtml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}

function multiline(value: string): string {
  return escapeHtml(value).replaceAll(/\r?\n/g, '<br>')
}

/** Notification for the shop team. Every customer-provided value is HTML-escaped. */
export function buildStaffNotification(input: ContactMessageInput, options: { to: string; adminUrl?: string }): EmailMessage {
  const subjectLabel = getContactSubjectLabel(input.subject)
  const rows: Array<[string, string]> = [
    ['Nom', input.name],
    ['Téléphone', formatPhoneForDisplay(input.phone)],
    ...(input.email ? ([['E-mail', input.email]] as Array<[string, string]>) : []),
    ['Sujet', subjectLabel],
    ...(input.orderNumber ? ([['N° de commande', input.orderNumber]] as Array<[string, string]>) : [])
  ]

  const html = [
    '<p>Nouveau message reçu depuis le formulaire de contact du site.</p>',
    '<table cellpadding="4">',
    ...rows.map(([label, value]) => `<tr><td><strong>${escapeHtml(label)}</strong></td><td>${escapeHtml(value)}</td></tr>`),
    '</table>',
    `<p><strong>Message :</strong><br>${multiline(input.message)}</p>`,
    options.adminUrl ? `<p><a href="${escapeHtml(options.adminUrl)}">Voir le message dans l'administration</a></p>` : ''
  ].join('')

  const text = [
    'Nouveau message reçu depuis le formulaire de contact du site.',
    '',
    ...rows.map(([label, value]) => `${label} : ${value}`),
    '',
    'Message :',
    input.message,
    ...(options.adminUrl ? ['', options.adminUrl] : [])
  ].join('\n')

  return {
    html,
    subject: `[Contact] ${subjectLabel} — ${input.name}`.replaceAll(/[\r\n]+/g, ' '),
    text,
    to: options.to
  }
}

/** Acknowledgement sent to the customer when they left an e-mail address. */
export function buildCustomerConfirmation(input: ContactMessageInput & { email: string }, storeName: string): EmailMessage {
  const firstLine = `Bonjour ${input.name},`
  const body = "Nous avons bien reçu votre message et nous vous répondrons dans les meilleurs délais, par téléphone ou par e-mail."

  return {
    html: [
      `<p>${escapeHtml(firstLine)}</p>`,
      `<p>${escapeHtml(body)}</p>`,
      `<p><strong>Votre message :</strong><br>${multiline(input.message)}</p>`,
      `<p>— ${escapeHtml(storeName)}</p>`
    ].join(''),
    subject: `Nous avons bien reçu votre message — ${storeName}`,
    text: [firstLine, '', body, '', 'Votre message :', input.message, '', `— ${storeName}`].join('\n'),
    to: input.email
  }
}
