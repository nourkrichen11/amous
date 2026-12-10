import { redirect } from 'next/navigation'

import { logoutCurrentUser } from '@/features/auth/session'

export default async function LogoutPage() {
  await logoutCurrentUser()
  redirect(`/?status=logged-out`)
}
