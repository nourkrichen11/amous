import type { AdminViewServerProps } from 'payload'

import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'

import { isAdminRole } from '@/access/isAdmin'
import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { TOTAL_SOURCE_ORIGIN } from '@/features/catalogueImport/normalize'

import { AdminCatalogueImportPanel } from './AdminCatalogueImportPanel'

/** /admin/import — import a supplier's Shopify catalogue (products + images) from the admin. */
export function AdminCatalogueImportView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req } = initPageResult

  if (!req.user) {
    redirect('/admin/login?redirect=%2Fadmin%2Fimport')
  }

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={initPageResult.locale}
      params={params}
      payload={req.payload}
      permissions={initPageResult.permissions}
      req={req}
      searchParams={searchParams}
      user={req.user || undefined}
      visibleEntities={initPageResult.visibleEntities}
    >
      <Gutter>
        <AdminPageHeader
          description="Importez les produits et les photos d'une boutique fournisseur Shopify. Les images sont enregistrées directement sur le serveur. Relancer un import ne crée jamais de doublon : il complète ce qui manque."
          eyebrow="Catalogue"
          title="Import de produits"
        />
        {isAdminRole(req.user as never) ? (
          <AdminCatalogueImportPanel defaultBrand="TOTAL" defaultShopUrl={TOTAL_SOURCE_ORIGIN} />
        ) : (
          <p>Accès réservé aux administrateurs.</p>
        )}
      </Gutter>
    </DefaultTemplate>
  )
}
