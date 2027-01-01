import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { CategoriesDropdown, type HeaderCategory } from './CategoriesDropdown'

const categories: HeaderCategory[] = [
  {
    children: [
      { name: 'Perceuses', slug: 'perceuses' },
      { name: 'Meuleuses', slug: 'meuleuses' },
      { name: 'Scies', slug: 'scies' },
      { name: 'Ponceuses', slug: 'ponceuses' },
      { name: 'Visseuses', slug: 'visseuses' },
      { name: 'Rabots', slug: 'rabots' }
    ],
    name: 'Outillage électroportatif',
    productCount: 198,
    slug: 'outillage-electroportatif'
  },
  { children: [], name: 'Jardinage', productCount: 77, slug: 'jardinage' }
]

function renderDropdown() {
  return render(
    <ul>
      <CategoriesDropdown categories={categories} className="nav-link" href="/nos-categories" label={<span>Catégories</span>} />
    </ul>
  )
}

describe('CategoriesDropdown', () => {
  it('keeps the label as a link to the categories page and opens the panel on hover', () => {
    renderDropdown()
    const trigger = screen.getByRole('link', { name: /Catégories/ })

    expect(trigger).toHaveAttribute('href', '/nos-categories')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    fireEvent.mouseEnter(trigger.closest('li') as HTMLElement)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
  })

  it('lists every category with its subcategories and a "Voir tout" link past five', () => {
    renderDropdown()
    fireEvent.mouseEnter(screen.getByRole('link', { name: /Catégories/ }).closest('li') as HTMLElement)

    expect(screen.getByRole('link', { name: /Outillage électroportatif/ })).toHaveAttribute('href', '/c/outillage-electroportatif')
    expect(screen.getByRole('link', { name: 'Perceuses' })).toHaveAttribute('href', '/c/outillage-electroportatif?sub=perceuses')
    expect(screen.queryByRole('link', { name: 'Rabots' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voir tout (+1)' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Jardinage/ })).toHaveAttribute('href', '/c/jardinage')
    expect(screen.getByRole('link', { name: /Toutes les catégories/ })).toHaveAttribute('href', '/nos-categories')
  })

  it('closes with Escape', () => {
    renderDropdown()
    const trigger = screen.getByRole('link', { name: /Catégories/ })
    fireEvent.focus(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    fireEvent.keyDown(trigger, { key: 'Escape' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })
})
