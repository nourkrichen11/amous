import { cookies as getCookies } from 'next/headers'
import type { ResponseCookie } from 'next/dist/compiled/@edge-runtime/cookies'
import { createLocalReq, generatePayloadCookie, loginOperation } from 'payload'

import type { Locale } from '@/i18n/config'
import { sendPasswordResetEmail } from '@/lib/email'
import { getPublicSiteUrl } from '@/lib/env'
import { createAuditLog } from '@/lib/audit'
import { getPayloadClient } from '@/lib/payload/getPayload'

import type { AddressInput, AuthResult, AuthUser, AuthUserSummary } from './types'
import {
  addressSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  isValidReturnTo,
  loginSchema,
  normalizeEmail,
  normalizeTunisianPhone,
  profileSchema,
  registerSchema,
  resetPasswordSchema
} from './validation'

const genericInvalidCredentials = 'Adresse e-mail ou mot de passe incorrect.'
const genericForgotPasswordMessage = 'Si un compte correspond a cette adresse, un lien de reinitialisation sera envoye.'
const adminAccessDeniedMessage = "Ce compte n'est pas autorise a acceder a l'administration."
const authCollectionSlug = 'users'

function mapUserSummary(user: Record<string, unknown>): AuthUserSummary {
  return {
    email: String(user.email || ''),
    firstName: String(user.firstName || ''),
    id: user.id as number | string,
    lastName: String(user.lastName || ''),
    preferredLocale: user.preferredLocale === 'ar' ? 'ar' : 'fr',
    role: user.role === 'admin' ? 'admin' : 'customer'
  }
}

function resolveReturnTo(locale: Locale, returnTo?: string | null, fallback = `/mon-compte`) {
  return isValidReturnTo(returnTo) ? String(returnTo) : fallback
}

export function resolveCustomerLoginRedirect(user: AuthUserSummary, locale: Locale, returnTo?: string | null) {
  if (user.role === 'admin') {
    return '/admin'
  }

  return resolveReturnTo(locale, returnTo)
}

export function buildCustomerRegistrationData(input: {
  email: string
  firstName: string
  lastName: string
  locale: Locale
  password: string
  phone?: string | null
}) {
  const phone = normalizeTunisianPhone(input.phone)

  return {
    active: true,
    email: normalizeEmail(input.email),
    emailVerified: false,
    firstName: input.firstName,
    lastName: input.lastName,
    normalizedPhone: phone,
    password: input.password,
    phone,
    preferredLocale: input.locale,
    role: 'customer' as const
  }
}

async function setAuthCookie(token: string) {
  const payload = await getPayloadClient()
  const authConfig = payload.collections[authCollectionSlug]?.config.auth

  if (!authConfig) {
    throw new Error(`No auth config found for collection: ${authCollectionSlug}`)
  }

  const cookieStore = await getCookies()
  // Expiry comes from authConfig.tokenExpiration (seconds), computed by Payload.
  const payloadCookie = generatePayloadCookie({
    collectionAuthConfig: authConfig,
    cookiePrefix: payload.config.cookiePrefix,
    returnCookieAsObject: true,
    token
  })

  if (payloadCookie.value) {
    const sameSite = typeof authConfig.cookies.sameSite === 'string' ? authConfig.cookies.sameSite.toLowerCase() : 'lax'

    cookieStore.set(payloadCookie.name, payloadCookie.value, {
      domain: authConfig.cookies.domain,
      expires: payloadCookie.expires ? new Date(payloadCookie.expires) : undefined,
      httpOnly: true,
      sameSite: sameSite as ResponseCookie['sameSite'],
      secure: authConfig.cookies.secure || false
    })
  }
}

async function updateLastLoginAt(userId: number | string) {
  const payload = await getPayloadClient()

  await payload.update({
    collection: authCollectionSlug,
    data: {
      lastLoginAt: new Date().toISOString()
    },
    id: userId,
    overrideAccess: true
  })
}

export async function authenticateUser(input: { email: string; password: string }) {
  const payload = await getPayloadClient()
  // Not payload.login(): with `removeTokenFromResponses: true` (Users.ts) the
  // local API deletes `token` from its result, so no session cookie was ever
  // set and every storefront login bounced back to /connexion. The underlying
  // operation returns the token; it never leaves the server (it only goes
  // into the httpOnly cookie below).
  const result = await loginOperation({
    collection: payload.collections[authCollectionSlug],
    data: {
      email: normalizeEmail(input.email),
      password: input.password
    },
    overrideAccess: true,
    req: await createLocalReq({}, payload)
  })

  if (!result.token) {
    throw new Error('Login succeeded but Payload returned no token.')
  }

  await setAuthCookie(result.token)

  const user = mapUserSummary(result.user as Record<string, unknown>)

  await updateLastLoginAt(user.id)

  return user
}

export async function registerCustomer(input: {
  acceptTerms: boolean
  email: string
  firstName: string
  lastName: string
  locale: Locale
  password: string
  passwordConfirmation: string
  phone?: string
  returnTo?: string
}): Promise<AuthResult<AuthUserSummary>> {
  const parsed = registerSchema.safeParse({
    ...input,
    acceptTerms: input.acceptTerms
  })

  if (!parsed.success) {
    return {
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
      formError: 'Merci de verifier les informations saisies.',
      ok: false
    }
  }

  const payload = await getPayloadClient()
  const email = normalizeEmail(parsed.data.email)
  const existing = await payload.find({
    collection: 'users',
    limit: 1,
    overrideAccess: true,
    where: {
      email: {
        equals: email
      }
    }
  })

  if (existing.docs[0]) {
    return {
      fieldErrors: {
        email: "Cette adresse e-mail est deja utilisee."
      },
      ok: false
    }
  }

  const created = await payload.create({
    collection: 'users',
    data: buildCustomerRegistrationData({
      email,
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      locale: input.locale,
      password: parsed.data.password,
      phone: parsed.data.phone
    }),
    overrideAccess: true
  })

  const loginResult = await authenticateUser({
    email,
    password: parsed.data.password
  })

  return {
      data: loginResult || mapUserSummary(created as Record<string, unknown>),
      ok: true,
      redirectTo: resolveReturnTo(input.locale, input.returnTo)
  }
}

export async function loginCustomer(input: {
  email: string
  locale: Locale
  password: string
  rememberMe?: boolean
  returnTo?: string
}): Promise<AuthResult<AuthUserSummary>> {
  const parsed = loginSchema.safeParse(input)

  if (!parsed.success) {
    return {
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
      formError: genericInvalidCredentials,
      ok: false
    }
  }

  try {
    const user = await authenticateUser({
      email: normalizeEmail(parsed.data.email),
      password: parsed.data.password
    })

    return {
      data: user,
      ok: true,
      redirectTo: resolveCustomerLoginRedirect(user, input.locale, parsed.data.returnTo)
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : ''

    if (message.includes('USER_INACTIVE')) {
      return {
        formError: 'Votre compte est desactive. Merci de contacter Amous BricoStar.',
        ok: false
      }
    }

    return {
      formError: genericInvalidCredentials,
      ok: false
    }
  }
}

export async function loginAdmin(input: { email: string; password: string }): Promise<AuthResult<AuthUserSummary>> {
  try {
    const user = await authenticateUser({
      email: input.email,
      password: input.password
    })

    if (user.role !== 'admin') {
      return {
        formError: adminAccessDeniedMessage,
        ok: false
      }
    }

    return {
      data: user,
      ok: true,
      redirectTo: '/admin'
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : ''

    if (message.includes('USER_INACTIVE')) {
      return {
        formError: 'Ce compte administrateur est desactive.',
        ok: false
      }
    }

    return {
      formError: genericInvalidCredentials,
      ok: false
    }
  }
}

export async function requestPasswordReset(input: { email: string; locale: Locale }) {
  const parsed = forgotPasswordSchema.safeParse(input)

  if (!parsed.success) {
    return {
      message: genericForgotPasswordMessage
    }
  }

  try {
    const payload = await getPayloadClient()
    // Returns the raw token, or null if no user matched — never branch on
    // that difference below, or this becomes an email-enumeration oracle.
    const token = await payload.forgotPassword({
      collection: 'users',
      data: {
        email: normalizeEmail(parsed.data.email)
      },
      disableEmail: true,
      expiration: 45 * 60 * 1000
    })

    if (token) {
      const resetUrl = `${getPublicSiteUrl()}/reinitialiser-mot-de-passe?token=${token}`
      // Never let email delivery failure change the response, and never log
      // the token itself — only that a send attempt failed.
      await sendPasswordResetEmail({ locale: input.locale, resetUrl, to: normalizeEmail(parsed.data.email) }).catch((error) => {
        console.error('[auth] failed to send password reset email', error instanceof Error ? error.message : error)
      })
    }
  } catch {
    // Keep generic response to prevent enumeration.
  }

  return {
    message: genericForgotPasswordMessage
  }
}

export async function resetPassword(input: { password: string; passwordConfirmation: string; token: string }, _locale: Locale): Promise<AuthResult> {
  const parsed = resetPasswordSchema.safeParse(input)

  if (!parsed.success) {
    return {
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
      formError: 'Merci de verifier les informations saisies.',
      ok: false
    }
  }

  try {
    const payload = await getPayloadClient()
    const result = (await payload.resetPassword({
      collection: 'users',
      data: {
        password: parsed.data.password,
        token: parsed.data.token
      },
      overrideAccess: true
    })) as { user?: { email?: string; id: number | string } }

    // payload.resetPassword() itself appends a fresh session rather than
    // clearing prior ones — our own flow never uses that session (it
    // redirects to /connexion below instead of setting a cookie), so clear
    // every session for this user, including the one it just created.
    // Reset implies the requester had no valid session to begin with (they
    // came in via an emailed token), so there's no "current session" to
    // preserve the way changePassword preserves one.
    if (result.user?.id) {
      await payload.update({
        collection: 'users',
        data: { sessions: [] },
        id: result.user.id,
        overrideAccess: true
      })

      await createAuditLog(payload, {
        adminId: result.user.id,
        entityId: result.user.id,
        entityReference: typeof result.user.email === 'string' ? result.user.email : String(result.user.id),
        entityType: 'user',
        event: 'password_reset_completed',
        summary: 'Mot de passe reinitialise via le lien recu par e-mail.'
      })
    }

    return {
      ok: true,
      redirectTo: `/connexion?status=password-reset-success`
    }
  } catch {
    return {
      formError: 'Le lien de reinitialisation est invalide ou expire.',
      ok: false
    }
  }
}

export async function updateProfile(input: { email: string; firstName: string; lastName: string; phone?: string; userId: number | string }) {
  const parsed = profileSchema.safeParse(input)

  if (!parsed.success) {
    return {
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
      ok: false as const
    }
  }

  const payload = await getPayloadClient()
  const normalizedEmail = normalizeEmail(parsed.data.email)
  const existing = await payload.find({
    collection: 'users',
    limit: 1,
    overrideAccess: true,
    where: {
      and: [
        {
          email: {
            equals: normalizedEmail
          }
        },
        {
          id: {
            not_equals: input.userId
          }
        }
      ]
    }
  })

  if (existing.docs[0]) {
    return {
      fieldErrors: {
        email: "Cette adresse e-mail est deja utilisee."
      },
      ok: false as const
    }
  }

  await payload.update({
    collection: 'users',
    data: {
      email: normalizedEmail,
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      normalizedPhone: normalizeTunisianPhone(parsed.data.phone),
      phone: normalizeTunisianPhone(parsed.data.phone)
    },
    id: input.userId,
    overrideAccess: true
  })

  return {
    ok: true as const
  }
}

export async function updateOwnProfile(actor: AuthUser, input: { email: string; firstName: string; lastName: string; phone?: string }) {
  if (actor.role !== 'customer') {
    return {
      fieldErrors: {},
      ok: false as const
    }
  }

  return updateProfile({
    ...input,
    userId: actor.id
  })
}

export async function changePassword(input: {
  confirmNewPassword: string
  currentPassword: string
  currentSid?: string
  email: string
  newPassword: string
  userId: number | string
}) {
  const parsed = changePasswordSchema.safeParse(input)

  if (!parsed.success) {
    return {
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
      ok: false as const
    }
  }

  const payload = await getPayloadClient()

  try {
    await payload.login({
      collection: 'users',
      data: {
        email: normalizeEmail(input.email),
        password: parsed.data.currentPassword
      }
    })
  } catch {
    return {
      fieldErrors: {
        currentPassword: 'Le mot de passe actuel est incorrect.'
      },
      ok: false as const
    }
  }

  await payload.update({
    collection: 'users',
    data: {
      password: parsed.data.newPassword,
      passwordChangedAt: new Date().toISOString()
    },
    id: input.userId,
    overrideAccess: true
  })

  // Revoke every OTHER session (other devices/browsers) while preserving
  // the one the user is actively authenticated with right now — they just
  // re-verified their current password, so there's no reason to also force
  // them to log back in on this device. The verification payload.login()
  // call above also appended its own throwaway session; the filter below
  // drops that too since it isn't currentSid.
  const fresh = (await payload.findByID({
    collection: 'users',
    id: input.userId,
    overrideAccess: true
  })) as { sessions?: Array<{ id: string }> }
  const remainingSessions = (fresh.sessions ?? []).filter((session) => session.id === input.currentSid)

  await payload.update({
    collection: 'users',
    data: { sessions: remainingSessions },
    id: input.userId,
    overrideAccess: true
  })

  await createAuditLog(payload, {
    adminId: input.userId,
    entityId: input.userId,
    entityReference: input.email,
    entityType: 'user',
    event: 'password_changed',
    summary: 'Mot de passe modifie depuis le compte client.'
  })

  return {
    ok: true as const
  }
}

export async function changeOwnPassword(actor: AuthUser, input: { confirmNewPassword: string; currentPassword: string; newPassword: string }) {
  if (actor.role !== 'customer') {
    return {
      fieldErrors: {},
      ok: false as const
    }
  }

  return changePassword({
    ...input,
    currentSid: actor.sid,
    email: actor.email,
    userId: actor.id
  })
}

export async function saveAddress(input: (Omit<AddressInput, 'phone'> & { phone?: string }) & { userId: number | string }) {
  const parsed = addressSchema.safeParse(input)

  if (!parsed.success) {
    return {
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
      ok: false as const
    }
  }

  const payload = await getPayloadClient()
  const user = (await payload.findByID({
    collection: 'users',
    id: input.userId,
    overrideAccess: true
  })) as { addresses?: AddressInput[] }

  const currentAddresses = Array.isArray(user.addresses) ? [...user.addresses] : []
  const address = {
    ...parsed.data,
    phone: normalizeTunisianPhone(parsed.data.phone) || ''
  }
  const nextAddresses = currentAddresses.filter((entry) => entry.id !== input.id)

  nextAddresses.push(
    input.id
      ? {
          ...address,
          id: input.id
        }
      : address
  )

  const normalizedAddresses = nextAddresses.map((entry) => ({
    ...entry,
    isDefault: address.isDefault ? entry.id === input.id || (!input.id && entry === nextAddresses[nextAddresses.length - 1]) : entry.isDefault
  }))

  const finalAddresses = normalizedAddresses.some((entry) => entry.isDefault)
    ? normalizedAddresses
    : normalizedAddresses.map((entry, index) => ({
        ...entry,
        isDefault: index === 0
      }))

  await payload.update({
    collection: 'users',
    data: {
      addresses: finalAddresses
    },
    id: input.userId,
    overrideAccess: true
  })

  return {
    ok: true as const
  }
}

export async function deleteAddress(input: { addressId: string; userId: number | string }) {
  const payload = await getPayloadClient()
  const user = (await payload.findByID({
    collection: 'users',
    id: input.userId,
    overrideAccess: true
  })) as { addresses?: AddressInput[] }

  const currentAddresses = Array.isArray(user.addresses) ? [...user.addresses] : []
  const nextAddresses = currentAddresses.filter((address) => address.id !== input.addressId)
  const finalAddresses = nextAddresses.map((address, index) => ({
    ...address,
    isDefault: nextAddresses.some((entry) => entry.isDefault) ? address.isDefault : index === 0
  }))

  await payload.update({
    collection: 'users',
    data: {
      addresses: finalAddresses
    },
    id: input.userId,
    overrideAccess: true
  })

  return {
    ok: true as const
  }
}
