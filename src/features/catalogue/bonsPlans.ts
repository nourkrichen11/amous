import { getDiscountPercent } from './pricing'
import type { ProductItem } from './types'

/** Biggest real discounts first (previousPrice > publicPrice), in-stock items only. */
export function pickTopDeals(products: ProductItem[], limit = 3): ProductItem[] {
  return products
    .filter((product) => product.stockStatus !== 'out_of_stock' && getDiscountPercent(product) > 0)
    .sort((a, b) => getDiscountPercent(b) - getDiscountPercent(a))
    .slice(0, limit)
}
