import { describe, expect, it } from 'vitest'

import { routePath, toStorefrontPath } from './paths'

describe('routePath', () => {
  it('maps a public storefront path to its internal French route', () => {
    expect(routePath('/')).toBe('/fr')
    expect(routePath('/panier')).toBe('/fr/panier')
    expect(routePath('/c/outillage?brand=bosch')).toBe('/fr/c/outillage')
    expect(routePath('/mon-compte/adresses')).toBe('/fr/mon-compte/adresses')
  })
})

describe('toStorefrontPath', () => {
  it('strips the legacy /fr and /ar prefixes', () => {
    expect(toStorefrontPath('/fr')).toBe('/')
    expect(toStorefrontPath('/fr/boutique')).toBe('/boutique')
    expect(toStorefrontPath('/ar/marques/bosch')).toBe('/marques/bosch')
    expect(toStorefrontPath('/fr?promotion=1')).toBe('/?promotion=1')
    expect(toStorefrontPath('/fr/boutique?sort=new')).toBe('/boutique?sort=new')
    expect(toStorefrontPath(' /fr/recherche?q=pro ')).toBe('/recherche?q=pro')
  })

  it('leaves other URLs alone', () => {
    expect(toStorefrontPath('/boutique')).toBe('/boutique')
    expect(toStorefrontPath('/francais')).toBe('/francais')
    expect(toStorefrontPath('/arrivages')).toBe('/arrivages')
    expect(toStorefrontPath('https://example.com/fr/x')).toBe('https://example.com/fr/x')
    expect(toStorefrontPath('#')).toBe('#')
    expect(toStorefrontPath(undefined)).toBeUndefined()
  })
})
