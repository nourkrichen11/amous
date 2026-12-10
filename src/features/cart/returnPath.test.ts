import { describe, expect, it } from 'vitest'

import { resolveCartReturnPath, withCartStatus } from './returnPath'

describe('cart return path', () => {
  it('only accepts same-site paths', () => {
    expect(resolveCartReturnPath('/c/outillage?brand=bosch', '/panier')).toBe('/c/outillage?brand=bosch')
    expect(resolveCartReturnPath('https://evil.example', '/panier')).toBe('/panier')
    expect(resolveCartReturnPath('//evil.example', '/panier')).toBe('/panier')
    expect(resolveCartReturnPath(String.raw`/\evil.example`, '/panier')).toBe('/panier')
    expect(resolveCartReturnPath('', '/panier')).toBe('/panier')
  })

  it('appends the status to existing filters instead of corrupting them', () => {
    expect(withCartStatus('/c/outillage?brand=bosch&page=2', { cart: 'added' })).toBe('/c/outillage?brand=bosch&page=2&cart=added')
    expect(withCartStatus('/', { cart: 'added' })).toBe('/?cart=added')
    expect(withCartStatus('/?cart=added', { cartError: 'out_of_stock' })).toBe('/?cartError=out_of_stock')
  })
})
