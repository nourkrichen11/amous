// Payload builds absolute media URLs (serverURL + /api/media/file/...).
// Media served by this same site is turned back into a relative path so
// next/image treats it as a local image and reads it in-process, instead of
// fetching it over the network. That fetch fails on the VPS: the server's own
// hostname resolves to 127.0.1.1 in /etc/hosts, and Next refuses to optimize
// images from private IPs.
const LOCAL_HOSTNAMES = ['localhost', '127.0.0.1', '::1']

function siteHostname(): string | undefined {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL || '').hostname
  } catch {
    return undefined
  }
}

export function normalizeMediaUrl(url?: string): string | undefined {
  if (!url) {
    return undefined
  }

  if (url.startsWith('/')) {
    return url
  }

  try {
    const parsed = new URL(url)

    if (LOCAL_HOSTNAMES.includes(parsed.hostname) || parsed.hostname === siteHostname()) {
      return `${parsed.pathname}${parsed.search}`
    }
  } catch {
    return url
  }

  return url
}
