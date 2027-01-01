import { redirect } from 'next/navigation'

import { logoutCurrentUser } from '@/features/auth/session'

// A Route Handler, not a page: Next.js only lets Route Handlers and Server
// Actions change cookies, so a page calling logout() crashed with a 500.
// Used by the customer account menu and the admin "Se deconnecter" links;
// always lands on the home page.
export async function GET() {
  await logoutCurrentUser()
  redirect('/?status=logged-out')
}
