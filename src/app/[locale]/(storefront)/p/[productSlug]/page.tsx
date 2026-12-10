import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { Breadcrumbs } from '@/components/navigation/Breadcrumbs'
import { ProductGallery } from '@/components/product/ProductGallery'
import { ProductGrid } from '@/components/product/ProductGrid'
import { StockBadge } from '@/components/product/StockBadge'
import { AddToCartForm } from '@/components/cart/AddToCartForm'
import { getProductUnitLabel } from '@/config/commerce'
import { parseDescription } from '@/features/catalogue/description'
import { getDiscountPercent } from '@/features/catalogue/pricing'
import { getProductBySlug, getRelatedProducts, getSiteSettings } from '@/features/catalogue/data'
import { formatTND } from '@/lib/formatting/currency'
import { getPublicSiteUrl } from '@/lib/env'
import { isLocale, t } from '@/i18n/config'

type ProductPageProps = {
  params: Promise<{ locale: string; productSlug: string }>
}

export const revalidate = 300

// No product is prerendered at build time; each one is rendered on its first
// visit and then served from the ISR cache (revalidated every 5 minutes).
export async function generateStaticParams(): Promise<Array<{ productSlug: string }>> {
  return []
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { locale: rawLocale, productSlug } = await params
  const locale = isLocale(rawLocale) ? rawLocale : 'fr'
  const product = await getProductBySlug(locale, productSlug)

  if (!product) {
    return {}
  }

  return {
    alternates: {
      canonical: `/p/${product.slug}`
    },
    description: product.seoDescription || product.shortDescription,
    title: product.seoTitle || product.name
  }
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { locale: rawLocale, productSlug } = await params
  const locale = isLocale(rawLocale) ? rawLocale : 'fr'
  const product = await getProductBySlug(locale, productSlug)

  if (!product) {
    notFound()
  }

  const [settings, related] = await Promise.all([
    getSiteSettings(locale),
    product.category ? getRelatedProducts(locale, product.category.id) : Promise.resolve([])
  ])

  const currentUrl = `${getPublicSiteUrl()}/p/${product.slug}`
  const whatsappText = encodeURIComponent(`${product.name}\nSKU: ${product.sku}\n${currentUrl}`)
  const whatsappHref = settings.whatsappNumber ? `https://wa.me/${settings.whatsappNumber}?text=${whatsappText}` : undefined
  const hasDiscount = typeof product.previousPrice === 'number' && product.previousPrice > product.publicPrice
  const relatedProducts = related.filter((item) => item.id !== product.id).slice(0, 4)
  const discountPercent = getDiscountPercent(product)
  const isUnavailable = product.stockStatus === 'out_of_stock' || product.stockQuantity < product.minimumOrderQuantity
  // The spec table lists every attribute; the buy box highlights the first few.
  const keySpecs = product.technicalAttributes.slice(0, 5)
  const descriptionBlocks = parseDescription(product.fullDescription || product.shortDescription, {
    dropSpecSection: product.technicalAttributes.length > 0
  })

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    brand: product.brand?.name,
    image: product.images[0]?.url ? [product.images[0].url] : undefined,
    name: product.name,
    offers: {
      '@type': 'Offer',
      availability: product.stockStatus === 'out_of_stock' ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
      price: product.publicPrice / 1000,
      priceCurrency: 'TND',
      url: currentUrl
    },
    sku: product.sku
  }

  return (
    <main className="container-page py-8" id="main-content">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <Breadcrumbs
        items={[
          { href: `/boutique`, label: t(locale, 'navigation.shop') },
          ...(product.category ? [{ href: `/c/${product.category.slug}`, label: product.category.name }] : []),
          { label: product.name }
        ]}
        locale={locale}
      />
      <section className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] xl:gap-12">
        <ProductGallery badge={discountPercent > 0 ? `-${discountPercent}%` : undefined} images={product.images} name={product.name} />

        <aside className="lg:sticky lg:top-24 lg:self-start">
          {product.brand ? (
            <Link
              className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--color-primary)] hover:underline"
              href={`/marques/${encodeURIComponent(product.brand.slug)}`}
            >
              {product.brand.name}
            </Link>
          ) : null}
          <h1 className="mt-2 text-2xl font-bold leading-tight text-[var(--color-navy-strong)] sm:text-[1.75rem]">{product.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--color-text-muted)]">
            <span>
              {t(locale, 'product.sku')}{' '}
              <span className="font-medium text-[var(--color-text)]" dir="ltr">
                {product.manufacturerReference || product.sku}
              </span>
            </span>
            {product.category ? (
              <Link className="hover:text-[var(--color-primary)] hover:underline" href={`/c/${product.category.slug}`}>
                {product.category.name}
              </Link>
            ) : null}
            {product.newProduct ? (
              <span className="rounded bg-[var(--color-navy)] px-2 py-0.5 text-[11px] font-bold uppercase text-white">{t(locale, 'product.new')}</span>
            ) : null}
          </div>

          <div className="mt-5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white p-5 shadow-[var(--shadow-subtle)]">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="text-3xl font-extrabold text-[var(--color-navy-strong)]" dir="ltr">
                {formatTND(product.publicPrice / 1000, locale)}
              </p>
              {hasDiscount ? (
                <>
                  <p className="text-base text-[var(--color-text-muted)] line-through" dir="ltr">
                    <span className="sr-only">Prix précédent : </span>
                    {formatTND((product.previousPrice ?? 0) / 1000, locale)}
                  </p>
                  <span className="rounded bg-[var(--color-primary)]/10 px-2 py-0.5 text-xs font-bold text-[var(--color-primary)]">-{discountPercent}%</span>
                </>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              {t(locale, 'product.vat')} · {t(locale, 'product.unit')} : {getProductUnitLabel(product.unit).toLowerCase()}
            </p>

            <div className="mt-4 border-t border-[var(--color-border)] pt-4">
              <StockBadge locale={locale} status={product.stockStatus} />
            </div>

            {isUnavailable ? (
              <p className="mt-4 rounded-[var(--radius-md)] bg-slate-50 p-3 text-sm leading-6 text-[var(--color-text-muted)]">{t(locale, 'product.unavailableHint')}</p>
            ) : (
              <AddToCartForm className="mt-4 grid gap-3" locale={locale} product={product} quantityInput sourcePath={`/p/${product.slug}`} />
            )}
            {whatsappHref ? (
              <Link
                className={
                  isUnavailable
                    ? 'mt-3 inline-flex min-h-[var(--touch-target)] w-full items-center justify-center rounded-md bg-[var(--color-primary)] px-4 font-semibold text-white hover:bg-[#c70511]'
                    : 'mt-3 inline-flex min-h-[var(--touch-target)] w-full items-center justify-center rounded-md border border-[var(--color-navy)] px-4 font-semibold text-[var(--color-navy)] hover:bg-[var(--color-navy-soft)]'
                }
                href={whatsappHref}
              >
                {t(locale, 'product.whatsappInquiry')}
              </Link>
            ) : null}
          </div>

          {product.shortDescription ? <p className="mt-5 text-sm leading-6 text-[var(--color-text-muted)]">{product.shortDescription}</p> : null}

          {keySpecs.length > 0 ? (
            <ul className="mt-4 grid gap-1.5 text-sm" role="list">
              {keySpecs.map((attribute) => (
                <li className="flex gap-2" key={`${attribute.label}-${attribute.value}`}>
                  <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-primary)]" />
                  <span>
                    <span className="font-semibold text-[var(--color-text)]">{attribute.label} :</span>{' '}
                    <span className="text-[var(--color-text-muted)]">
                      {attribute.value} {attribute.unit}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </aside>
      </section>

      <section className="mt-12 grid gap-8 lg:grid-cols-[minmax(0,1fr)_26rem] xl:gap-12">
        {descriptionBlocks.length > 0 ? (
          <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white p-6">
            <h2 className="text-xl font-bold text-[var(--color-navy-strong)]">{t(locale, 'product.description')}</h2>
            <div className="mt-4 space-y-3 text-[15px] leading-7 text-[var(--color-text-muted)]">
              {descriptionBlocks.map((block, index) =>
                block.type === 'heading' ? (
                  <h3 className="pt-2 text-base font-semibold text-[var(--color-navy-strong)]" key={index}>
                    {block.text}
                  </h3>
                ) : block.type === 'list' ? (
                  <ul className="grid gap-1.5" key={index} role="list">
                    {block.items.map((item, itemIndex) => (
                      <li className="flex gap-2.5" key={itemIndex}>
                        <span aria-hidden="true" className="mt-[0.7rem] h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p key={index}>{block.text}</p>
                )
              )}
            </div>
          </div>
        ) : (
          <div />
        )}
        {product.technicalAttributes.length > 0 ? (
          <div className="self-start overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white">
            <h2 className="border-b border-[var(--color-border)] px-5 py-4 text-xl font-bold text-[var(--color-navy-strong)]">
              {t(locale, 'product.technicalAttributes')}
            </h2>
            <dl className="text-sm">
              {product.technicalAttributes.map((attribute) => (
                <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 px-5 py-3 odd:bg-slate-50" key={`${attribute.label}-${attribute.value}`}>
                  <dt className="font-medium text-[var(--color-text)]">{attribute.label}</dt>
                  <dd className="text-[var(--color-text-muted)]">
                    {attribute.value} {attribute.unit}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
      </section>
      {relatedProducts.length > 0 ? (
        <section className="mt-12">
          <h2 className="text-2xl font-bold">{t(locale, 'product.relatedProducts')}</h2>
          <div className="mt-5">
            <ProductGrid locale={locale} products={relatedProducts} />
          </div>
        </section>
      ) : null}
    </main>
  )
}
