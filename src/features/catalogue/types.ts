import type { Locale } from '@/i18n/config'

export type ID = string | number

export type MediaItem = {
  id: ID
  alt?: string
  height?: number
  url?: string
  width?: number
}

export type CategoryItem = {
  id: ID
  name: string
  slug: string
  shortDescription?: string
  longDescription?: unknown
  image?: MediaItem
  icon?: string
  displayOrder?: number
  featured?: boolean
  showOnHomepage?: boolean
  productCount?: number
  parent?: {
    id: ID
    name: string
    slug: string
  }
  seo?: {
    metaDescription?: string
    metaTitle?: string
    noIndex?: boolean
  }
  children?: Array<{
    id: ID
    name: string
    slug: string
  }>
}

export type BrandItem = {
  id: ID
  name: string
  slug: string
  logo?: MediaItem
  description?: string
  seo?: {
    title?: string
    description?: string
  }
}

/** Brand as listed on the /marques directory: published product count and main categories. */
export type BrandDirectoryItem = BrandItem & {
  productCount: number
  topCategories: Array<{ name: string; productCount: number; slug: string }>
}

export type ProductAttribute = {
  label: string
  value: string
  unit?: string
}

export type ProductItem = {
  id: ID
  name: string
  slug: string
  sku: string
  manufacturerReference?: string
  barcode?: string
  shortDescription?: string
  fullDescription?: string
  category?: CategoryItem
  brand?: BrandItem
  images: MediaItem[]
  publicPrice: number
  previousPrice?: number
  vatRate: number
  stockQuantity: number
  reservedStock?: number
  lowStockThreshold?: number
  stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock'
  unit: 'piece' | 'unit' | 'box' | 'lot' | 'metre' | 'square_metre' | 'kilogram' | 'litre' | 'pair' | 'roll' | 'bag' | 'pack'
  minimumOrderQuantity: number
  quantityIncrement: number
  featured?: boolean
  newProduct?: boolean
  promotionalProduct?: boolean
  technicalAttributes: ProductAttribute[]
  seoTitle?: string
  seoDescription?: string
}

export type SiteSettingsData = {
  siteName: string
  phone?: string
  whatsappNumber?: string
  email?: string
  address?: string
  searchPlaceholder?: string
  socialLinks?: Array<{ label: string; url: string }>
  copyrightText?: string
  defaultSeoTitle?: string
  defaultSeoDescription?: string
}

export type HomepageData = {
  announcementText?: string
  heroTitle: string
  heroSubtitle?: string
  heroCtaLabel?: string
  heroCtaUrl?: string
  featuredCategories: CategoryItem[]
  featuredProducts: ProductItem[]
  featuredBrands: BrandItem[]
  benefits: Array<{ title: string; description?: string }>
}

export type HomepageSectionsData = {
  mainCategories: CategoryItem[]
  bestSellingProducts: ProductItem[]
  currentPromotions: ProductItem[]
  partnerBrands: BrandItem[]
  newProducts: ProductItem[]
}

export type ProductQuery = {
  locale: Locale
  categoryId?: ID
  categoryIds?: ID[]
  brandSlug?: string
  brandSlugs?: string[]
  /** Fixed brand restriction (brand pages), applied on top of URL filters. */
  brandIds?: ID[]
  minPrice?: number
  maxPrice?: number
  inStock?: boolean
  stockStatuses?: ProductItem['stockStatus'][]
  promotion?: boolean
  newProduct?: boolean
  featured?: boolean
  search?: string
  /** 'nameAndReference' limits search to name, SKU and manufacturer reference (category search). */
  searchScope?: 'catalog' | 'nameAndReference'
  page?: number
  pageSize?: number
  sort?: string
}

export type ProductListing = {
  products: ProductItem[]
  totalDocs: number
  totalPages: number
  page: number
}
