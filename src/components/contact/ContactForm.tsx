'use client'

import { CheckCircle2, Send } from 'lucide-react'
import { useActionState, useId, useState, type ReactNode } from 'react'
import { useFormStatus } from 'react-dom'

import { submitContactAction, type ContactFormState } from '@/features/contact/actions'
import { CONTACT_SUBJECTS, SUBJECTS_WITH_ORDER_NUMBER, type ContactSubject } from '@/features/contact/subjects'
import { CONTACT_MESSAGE_MAX, HONEYPOT_FIELD } from '@/features/contact/validation'
import { cn } from '@/lib/utils/cn'

const controlClass =
  'w-full rounded-[var(--radius-md)] border bg-white px-4 text-sm text-[var(--color-text)] outline-none transition placeholder:text-[#94a3b8] focus:border-[var(--color-navy)] focus:ring-2 focus:ring-[var(--color-navy)]/10'

function Field({
  children,
  error,
  hint,
  id,
  label,
  optional
}: {
  children: ReactNode
  error?: string
  hint?: string
  id: string
  label: string
  optional?: boolean
}) {
  return (
    <div className="grid content-start gap-1.5">
      <label className="text-sm font-semibold text-[var(--color-navy)]" htmlFor={id}>
        {label}
        {optional ? <span className="ms-1 font-normal text-[var(--color-text-muted)]">(facultatif)</span> : null}
      </label>
      {children}
      {error ? (
        <p className="text-sm text-[var(--color-error)]" id={`${id}-error`}>
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-[var(--color-text-muted)]" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  )
}

function describedBy(id: string, error?: string, hint?: string) {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined
}

function stateClass(error?: string) {
  return error ? 'border-red-300 focus:border-red-400' : 'border-[var(--color-border)] hover:border-[#bfc9d5]'
}

function SubmitButton() {
  const { pending } = useFormStatus()

  return (
    <button
      className="inline-flex min-h-[var(--touch-target)] w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-md)] bg-[var(--color-primary)] px-6 text-sm font-bold text-white transition-colors hover:bg-[var(--color-primary-hover)] disabled:cursor-wait disabled:opacity-70 sm:w-auto"
      disabled={pending}
      type="submit"
    >
      <Send aria-hidden="true" size={16} />
      {pending ? 'Envoi en cours…' : 'Envoyer le message'}
    </button>
  )
}

export function ContactForm() {
  const [state, formAction] = useActionState<ContactFormState, FormData>(submitContactAction, {})

  // Remounting on each reply re-applies echoed values (after an error) or clears everything (after success).
  return <ContactFormFields formAction={formAction} key={state.replyId ?? 0} state={state} />
}

function ContactFormFields({ formAction, state }: { formAction: (formData: FormData) => void; state: ContactFormState }) {
  const values = state.ok ? undefined : state.values
  const [subject, setSubject] = useState<string>(values?.subject ?? '')
  const [messageLength, setMessageLength] = useState(values?.message.length ?? 0)
  const baseId = useId()
  const id = (name: string) => `${baseId}-${name}`
  const errors = state.fieldErrors ?? {}
  const showOrderNumber = SUBJECTS_WITH_ORDER_NUMBER.includes(subject as ContactSubject)

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      {state.message ? (
        <div
          aria-live="polite"
          className={cn(
            'flex items-start gap-3 rounded-[var(--radius-md)] border px-4 py-3 text-sm leading-6',
            state.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-red-200 bg-red-50 text-red-900'
          )}
          role="status"
        >
          {state.ok ? <CheckCircle2 aria-hidden="true" className="mt-0.5 shrink-0 text-emerald-600" size={18} /> : null}
          {state.message}
        </div>
      ) : null}

      {/* Honeypot: hidden from people and assistive tech; bots that fill it are silently ignored. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={id(HONEYPOT_FIELD)}>Ne pas remplir</label>
        <input autoComplete="off" id={id(HONEYPOT_FIELD)} name={HONEYPOT_FIELD} tabIndex={-1} type="text" />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field error={errors.name} id={id('name')} label="Nom et prénom">
          <input
            aria-describedby={describedBy(id('name'), errors.name)}
            aria-invalid={errors.name ? true : undefined}
            autoComplete="name"
            className={cn(controlClass, 'min-h-12', stateClass(errors.name))}
            defaultValue={values?.name}
            id={id('name')}
            maxLength={80}
            name="name"
            required
          />
        </Field>
        <Field error={errors.phone} hint="Nous vous rappelons sur ce numéro." id={id('phone')} label="Téléphone">
          <input
            aria-describedby={describedBy(id('phone'), errors.phone, 'hint')}
            aria-invalid={errors.phone ? true : undefined}
            autoComplete="tel"
            className={cn(controlClass, 'min-h-12 text-start', stateClass(errors.phone))}
            defaultValue={values?.phone}
            dir="ltr"
            id={id('phone')}
            inputMode="tel"
            name="phone"
            placeholder="Votre numéro"
            required
            type="tel"
          />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field error={errors.email} hint="Pour recevoir une confirmation." id={id('email')} label="E-mail" optional>
          <input
            aria-describedby={describedBy(id('email'), errors.email, 'hint')}
            aria-invalid={errors.email ? true : undefined}
            autoComplete="email"
            className={cn(controlClass, 'min-h-12', stateClass(errors.email))}
            defaultValue={values?.email}
            dir="ltr"
            id={id('email')}
            name="email"
            type="email"
          />
        </Field>
        <Field error={errors.subject} id={id('subject')} label="Sujet">
          <select
            aria-describedby={describedBy(id('subject'), errors.subject)}
            aria-invalid={errors.subject ? true : undefined}
            className={cn(controlClass, 'min-h-12 cursor-pointer', stateClass(errors.subject))}
            defaultValue={values?.subject ?? ''}
            id={id('subject')}
            name="subject"
            onChange={(event) => setSubject(event.currentTarget.value)}
            required
          >
            <option disabled value="">
              Choisissez un sujet…
            </option>
            {CONTACT_SUBJECTS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {showOrderNumber ? (
        <Field error={errors.orderNumber} id={id('orderNumber')} label="Numéro de commande" optional>
          <input
            aria-describedby={describedBy(id('orderNumber'), errors.orderNumber)}
            className={cn(controlClass, 'min-h-12 sm:max-w-xs', stateClass(errors.orderNumber))}
            defaultValue={values?.orderNumber}
            dir="ltr"
            id={id('orderNumber')}
            maxLength={40}
            name="orderNumber"
            placeholder="Ex. AM-2026-00123"
          />
        </Field>
      ) : null}

      <Field error={errors.message} id={id('message')} label="Votre message">
        <textarea
          aria-describedby={describedBy(id('message'), errors.message)}
          aria-invalid={errors.message ? true : undefined}
          className={cn(controlClass, 'min-h-40 resize-y py-3 leading-6', stateClass(errors.message))}
          defaultValue={values?.message}
          id={id('message')}
          maxLength={CONTACT_MESSAGE_MAX}
          name="message"
          onChange={(event) => setMessageLength(event.currentTarget.value.length)}
          placeholder="Décrivez votre besoin : référence du produit, quantité, question…"
          required
        />
        <p aria-hidden="true" className="text-end text-xs tabular-nums text-[var(--color-text-muted)]">
          {messageLength} / {CONTACT_MESSAGE_MAX}
        </p>
      </Field>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-5 text-[var(--color-text-muted)]">Vos coordonnées servent uniquement à répondre à votre demande.</p>
        <SubmitButton />
      </div>
    </form>
  )
}
