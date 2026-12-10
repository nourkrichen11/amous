/**
 * Product descriptions are stored as plain text (textarea) where imported or
 * hand-written content uses a light convention: short lines followed by
 * "• " bullets are section headings, "• " lines are list items, the rest are
 * paragraphs. This turns that text into blocks the product page can render
 * with real headings and lists instead of one grey wall of text.
 */
export type DescriptionBlock =
  | { type: 'heading'; text: string }
  | { items: string[]; type: 'list' }
  | { text: string; type: 'paragraph' }

const BULLET = /^[•\-*–]\s+/

/** Headings for spec sections; dropped when the spec table already shows them. */
const SPEC_HEADING = /^(sp[ée]cifications?|caract[ée]ristiques)(\s+techniques?)?\s*:?$/i

function isHeadingCandidate(line: string) {
  return line.length > 0 && line.length <= 60 && !BULLET.test(line) && !/[.!?]$/.test(line)
}

export function parseDescription(text: string | undefined, options: { dropSpecSection?: boolean } = {}): DescriptionBlock[] {
  if (!text?.trim()) return []

  const lines = text.split(/\r?\n/).map((line) => line.trim())
  const blocks: DescriptionBlock[] = []
  let skippingSpecSection = false

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (!line) continue

    const nextNonEmpty = lines.slice(index + 1).find(Boolean)
    const isBullet = BULLET.test(line)

    if (!isBullet && isHeadingCandidate(line) && nextNonEmpty && BULLET.test(nextNonEmpty)) {
      skippingSpecSection = Boolean(options.dropSpecSection && SPEC_HEADING.test(line))
      if (!skippingSpecSection) blocks.push({ text: line.replace(/\s*:$/, ''), type: 'heading' })
      continue
    }

    if (isBullet) {
      if (skippingSpecSection) continue
      const item = line.replace(BULLET, '')
      const last = blocks[blocks.length - 1]
      if (last?.type === 'list') last.items.push(item)
      else blocks.push({ items: [item], type: 'list' })
      continue
    }

    skippingSpecSection = false
    blocks.push({ text: line, type: 'paragraph' })
  }

  return blocks
}
