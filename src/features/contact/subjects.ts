export const CONTACT_SUBJECTS = [
  { label: 'Question sur une commande', value: 'order' },
  { label: 'Conseil produit', value: 'product' },
  { label: 'Retour ou garantie', value: 'return' },
  { label: 'Devis professionnel', value: 'quote' },
  { label: 'Autre demande', value: 'other' }
] as const

export type ContactSubject = (typeof CONTACT_SUBJECTS)[number]['value']

export const CONTACT_SUBJECT_VALUES = CONTACT_SUBJECTS.map((subject) => subject.value) as [ContactSubject, ...ContactSubject[]]

/** Subjects for which the form shows the optional order-number field. */
export const SUBJECTS_WITH_ORDER_NUMBER: readonly ContactSubject[] = ['order', 'return']

export function getContactSubjectLabel(value: ContactSubject): string {
  return CONTACT_SUBJECTS.find((subject) => subject.value === value)?.label ?? value
}
