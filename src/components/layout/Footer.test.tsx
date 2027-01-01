/* eslint-disable @next/next/no-img-element */

import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { Footer } from './Footer'

vi.mock('next/image', () => ({
  default: ({ alt, fill, priority, src, unoptimized, ...props }: Record<string, unknown>) => {
    void fill
    void priority
    void unoptimized

    return <img alt={String(alt)} src={String(src)} {...props} />
  }
}))

describe('Footer', () => {
  it('shows confirmed store contacts and never the seeded placeholders', () => {
    const { container } = render(
      <Footer
        locale="fr"
        settings={{ address: 'Tunis, Tunisie', email: 'contact@amous.local', phone: '+216 00 000 000', siteName: 'Amous', whatsappNumber: '21600000000' }}
      />
    )

    expect(screen.queryByRole('link', { name: 'Appeler le +216 97 230 340' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Appeler le +216 21 028 038' })).toHaveAttribute('href', 'tel:+21621028038')
    expect(container.textContent).not.toMatch(/00 000 000|amous\.local|Tunis, Tunisie/)
    expect(screen.getByText('WhatsApp').closest('a')).toHaveAttribute('href', 'https://wa.me/21621028038')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.getByText(/Appelez-nous pour connaître nos horaires/)).toBeInTheDocument()
  })

  it('renders the store address and navigation, without an FAQ', () => {
    render(<Footer locale="fr" settings={{ siteName: 'Amous' }} />)

    // No map or directions in the footer: they live on /contact.
    expect(screen.queryByTitle(/Carte : emplacement/)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Itinéraire/ })).not.toBeInTheDocument()
    expect(screen.getByText('Route Manzel Cheker, KM 4')).toBeInTheDocument()

    expect(screen.queryByText('Questions fréquentes')).not.toBeInTheDocument()
    expect(document.querySelector('details')).toBeNull()
    expect(screen.getByRole('link', { name: /Poser une question/ })).toHaveAttribute('href', 'https://wa.me/21621028038')

    const shop = screen.getByRole('navigation', { name: 'Boutique' })
    expect(within(shop).getByRole('link', { name: 'Tous les produits' })).toHaveAttribute('href', '/boutique')
    expect(screen.getByText(new RegExp(`© ${new Date().getFullYear()} Amous BricoStar`))).toBeInTheDocument()
  })
})
