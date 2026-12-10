import type { MetadataRoute } from 'next'

import { getPublicSiteUrl } from '@/lib/env'

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getPublicSiteUrl()

  return {
    rules: [
      {
        allow: '/',
        disallow: ['/api/', '/admin', '/backoffice', '/recherche', '/panier', '/commande', '/mon-compte'],
        userAgent: '*'
      }
    ],
    sitemap: `${siteUrl}/sitemap.xml`
  }
}
