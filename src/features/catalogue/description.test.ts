import { describe, expect, it } from 'vitest'

import { parseDescription } from './description'

const sample = `Profitez d'une alimentation fiable.

Spécifications Techniques
• Tension: 20 V
• Poids: 2,6 kg

Équipements & Accessoires
• Batterie 20 V
• Chargeur

Un dernier paragraphe.`

describe('parseDescription', () => {
  it('turns headings, bullets and paragraphs into blocks', () => {
    expect(parseDescription(sample)).toEqual([
      { text: "Profitez d'une alimentation fiable.", type: 'paragraph' },
      { text: 'Spécifications Techniques', type: 'heading' },
      { items: ['Tension: 20 V', 'Poids: 2,6 kg'], type: 'list' },
      { text: 'Équipements & Accessoires', type: 'heading' },
      { items: ['Batterie 20 V', 'Chargeur'], type: 'list' },
      { text: 'Un dernier paragraphe.', type: 'paragraph' }
    ])
  })

  it('drops the spec section when the spec table already shows it', () => {
    const blocks = parseDescription(sample, { dropSpecSection: true })
    expect(blocks.map((block) => (block.type === 'list' ? block.items[0] : block.text))).toEqual([
      "Profitez d'une alimentation fiable.",
      'Équipements & Accessoires',
      'Batterie 20 V',
      'Un dernier paragraphe.'
    ])
  })

  it('returns nothing for empty text', () => {
    expect(parseDescription(undefined)).toEqual([])
    expect(parseDescription('  ')).toEqual([])
  })
})
