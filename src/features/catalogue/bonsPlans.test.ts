import { describe, expect, it } from 'vitest'

import { pickTopDeals } from './bonsPlans'
import type { ProductItem } from './types'

function product(id: number, publicPrice: number, previousPrice?: number, stockStatus: ProductItem['stockStatus'] = 'in_stock') {
  return { id, previousPrice, publicPrice, stockStatus } as unknown as ProductItem
}

describe('pickTopDeals', () => {
  it('orders by biggest real discount and skips out-of-stock or undiscounted items', () => {
    const deals = pickTopDeals([
      product(1, 90000, 100000), // -10%
      product(2, 50000, 100000, 'out_of_stock'), // -50%, out of stock
      product(3, 70000, 100000), // -30%
      product(4, 80000), // no previous price
      product(5, 75000, 100000), // -25%
      product(6, 2000, 100000, 'out_of_stock')
    ])

    expect(deals.map((deal) => deal.id)).toEqual([3, 5, 1])
  })
})
