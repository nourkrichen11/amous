import type { CollectionConfig } from 'payload'

import { isAdmin } from '@/access/isAdmin'
import { CONTACT_SUBJECTS } from '@/features/contact/subjects'

/**
 * Messages sent from the public /contact form. Created only by the contact
 * server action (overrideAccess); staff read and follow them up here, so a
 * message is never lost even if the notification e-mail is.
 */
export const ContactMessages: CollectionConfig = {
  slug: 'contact-messages',
  admin: {
    defaultColumns: ['name', 'subject', 'phone', 'status', 'createdAt'],
    group: 'Ventes',
    listSearchableFields: ['name', 'phone', 'email', 'orderNumber'],
    useAsTitle: 'name'
  },
  labels: {
    plural: 'Messages de contact',
    singular: 'Message de contact'
  },
  access: {
    create: isAdmin,
    delete: isAdmin,
    read: isAdmin,
    update: isAdmin
  },
  defaultSort: '-createdAt',
  fields: [
    {
      name: 'status',
      type: 'select',
      defaultValue: 'new',
      index: true,
      label: 'Statut',
      options: [
        { label: 'Nouveau', value: 'new' },
        { label: 'Répondu', value: 'replied' },
        { label: 'Clôturé', value: 'closed' }
      ],
      required: true,
      admin: { position: 'sidebar' }
    },
    { name: 'name', type: 'text', label: 'Nom', required: true },
    { name: 'phone', type: 'text', label: 'Téléphone', required: true, index: true },
    { name: 'email', type: 'email', label: 'E-mail' },
    {
      name: 'subject',
      type: 'select',
      label: 'Sujet',
      options: CONTACT_SUBJECTS.map((subject) => ({ label: subject.label, value: subject.value })),
      required: true
    },
    { name: 'orderNumber', type: 'text', label: 'N° de commande' },
    { name: 'message', type: 'textarea', label: 'Message', required: true },
    {
      name: 'internalNote',
      type: 'textarea',
      label: 'Note interne',
      admin: { description: "Visible uniquement par l'équipe (suivi, réponse apportée…)." }
    }
  ]
}
