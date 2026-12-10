/**
 * Pure helpers that turn a raw Shopify product (from
 * https://totaltunisia.com/products.json) into the shape the Amous importer
 * writes into Payload. No network / Payload access here so it stays testable.
 */

export type ShopifyImage = { id: number; position: number; src: string }
export type ShopifyVariant = {
  available: boolean
  compare_at_price: string | null
  price: string
  sku: string | null
}
export type ShopifyProduct = {
  body_html: string | null
  handle: string
  id: number
  images: ShopifyImage[]
  product_type: string
  tags: string[]
  title: string
  variants: ShopifyVariant[]
}

export type NormalizedProduct = {
  available: boolean
  categorySlug: string
  fullDescription: string
  images: Array<{ id: number; url: string }>
  manufacturerReference?: string
  name: string
  previousPrice?: number
  publicPrice: number
  shortDescription: string
  sku: string
  slug: string
  sourceId: number
  sourceUrl: string
  technicalAttributes: Array<{ label: string; value: string }>
}

export const TOTAL_SOURCE_ORIGIN = 'https://totaltunisia.com'

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[’']/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * Keywords are matched as word prefixes on a diacritic-free, lowercase text.
 * A keyword ending with `$` must match a whole word (e.g. `vis$` must not hit
 * `visseuse`). The category whose keyword appears EARLIEST in the title wins:
 * product names start with the main noun ("Perceuse ... avec coffret de
 * mèches" → perceuse, not mèches).
 */
const categoryRules: Array<{ keywords: string[]; slug: string }> = [
  {
    slug: 'soudage',
    keywords: ['soud', 'electrode', 'masque de soud', 'baguette de soud', 'etain']
  },
  {
    slug: 'pompes-et-generateurs',
    keywords: ['pompe', 'motopompe', 'moto pompe', 'groupe electrogene', 'generateur', 'groupe$', 'vide cave', 'vid cave', 'surpresseur', 'moteur a essence', 'boite de controle']
  },
  {
    slug: 'pneumatique',
    keywords: ['compresseur', 'pneumatique', 'gonfleur', 'soufflette', 'tuyau d air', 'flexible d air']
  },
  {
    slug: 'peinture',
    keywords: ['peinture', 'pinceau', 'rouleau', 'pistolet a peinture', 'bac a peinture', 'spatule', 'couteau a enduire', 'malaxeur']
  },
  {
    slug: 'outillage-electroportatif',
    keywords: [
      'perceuse', 'meuleuse', 'ponceuse', 'visseuse', 'perforateur', 'marteau perforateur', 'burineur', 'scie circulaire',
      'scie sauteuse', 'sauteuse', 'scie a sabre', 'scie a onglet', 'scie sur table', 'scie plongeante', 'decapeur', 'rabot',
      'defonceuse', 'affleureuse', 'cle a choc', 'boulonneuse', 'batterie', 'chargeur', 'kit chargeur', 'mixeur', 'polisseuse',
      'lustreuse', 'outil multifonction', 'multitool', 'kit combine', 'pistolet a colle', 'agrafeuse electrique', 'cloueur', 'cloueuse',
      'tronconneuse a disque', 'tronconneuse a metaux', 'rainureuse', 'carrelette electrique', 'aspirateur', 'mandrin', 'carotteuse', 'plateau de poncage'
    ]
  },
  {
    slug: 'jardinage',
    keywords: [
      'secateur', 'tondeuse', 'taille haie', 'debroussailleuse', 'coupe bordure', 'motoculteur', 'motobineuse', 'tronconneuse',
      'pulverisateur', 'arrosage', 'arroseur', 'rateau', 'binette', 'souffleur', 'soufleur', 'aspiro souffleur', 'broyeur',
      'elagueur', 'scie a elaguer', 'guide chaine', 'chaine de tronconneuse', 'tariere', 'fil de coupe', 'bobine', 'cisaille a haie', 'jardin', 'pelle', 'pioche', 'fourche', 'brouette', 'hache', 'serpe'
    ]
  },
  {
    slug: 'protection-et-securite',
    keywords: [
      'gant', 'chaussure', 'botte', 'manteau', 'salopette', 'casque', 'lunette', 'gilet', 'vest', 'veste', 'pantalon', 'combinaison', 'masque',
      'cadenas', 'securite', 'harnais', 'bouchon d oreille', 'genouillere', 'protection', 'ceinture', 'tablier', 'impermeable'
    ]
  },
  {
    slug: 'mesure-et-controle',
    keywords: [
      'niveau', 'metre', 'ruban', 'multimetre', 'telemetre', 'laser', 'equerre', 'pied a coulisse', 'detecteur', 'kit de mesure', 'hygrometre', 'thermo hygrometre', 'sonometre', 'kit de test', 'testeur',
      'thermometre', 'trepied', 'pince amperemetrique', 'micrometre', 'rapporteur', 'cordeau', 'fil a plomb', 'compas'
    ]
  },
  {
    slug: 'manutention-et-levage',
    keywords: [
      'cric', 'palan', 'treuil', 'sangle', 'chandelle', 'diable', 'chariot', 'echelle', 'escabeau', 'elingue', 'transpalette',
      'grue', 'leve', 'plateau roulant'
    ]
  },
  {
    slug: 'electricite',
    keywords: [
      'rallonge', 'enrouleur', 'pile$', 'piles$', 'prise', 'multiprise', 'cable', 'lampe', 'torche', 'projecteur', 'baladeuse', 'eclairage',
      'ampoule', 'interrupteur', 'pince a denuder', 'denudeur', 'tournevis testeur', 'onduleur', 'regulateur', 'stabilisateur'
    ]
  },
  {
    slug: 'boulonnerie-visserie',
    keywords: ['vis$', 'boulon$', 'boulons$', 'ecrou', 'cheville', 'rivet$', 'rivets$', 'rondelle', 'tige filetee', 'goujon']
  },
  {
    slug: 'abrasifs',
    keywords: [
      'disque', 'meule', 'roue a meuler', 'abrasif', 'papier de verre', 'papier abrasif', 'toile emeri', 'brosse',
      'feuille abrasive', 'patin', 'pierre a aiguiser', 'affuteur'
    ]
  },
  {
    slug: 'coupe-et-percage',
    keywords: [
      'meche', 'foret', 'scie cloche', 'lame', 'coupe carreau', 'carrelette', 'coupe boulon', 'cisaille', 'ciseau', 'cutter',
      'couteau', 'scie', 'emporte piece', 'taraud', 'filiere', 'fraise', 'trepan', 'coupe tube', 'coupe verre', 'grignoteuse'
    ]
  },
  {
    slug: 'tuyauterie-et-accessoires',
    keywords: ['tuyau', 'raccord', 'cintreuse', 'evaseur', 'coupe tuyau', 'debouchoir', 'ventouse', 'plomberie', 'robinet']
  },
  {
    slug: 'ateliers-professionnels',
    keywords: [
      'etabli', 'etau', 'servante', 'caisse a outils', 'boite a outils', 'sac a outils', 'sac$', 'valise',
      'chariot a outils', 'presse', 'organiseur', 'rangement'
    ]
  },
  {
    slug: 'materiel-equipement',
    keywords: [
      'nettoyeur haute pression', 'nettoyeur', 'betonniere', 'machine vibrante', 'vibreur', 'aiguille vibrante', 'plaque vibrante',
      'plaque reversible', 'pilonneuse', 'dameuse', 'generateur d air chaud', 'chauffage', 'construction', 'malaxeur a beton',
      'echafaudage', 'brouette', 'roue$'
    ]
  },
  {
    slug: 'quincaillerie',
    keywords: [
      'quincaillerie', 'serrure', 'charniere', 'crochet', 'chaine', 'colle', 'silicone', 'mastic', 'ruban adhesif', 'scotch',
      'corde', 'fil de fer', 'agrafe', 'clou', 'aimant', 'cale'
    ]
  },
  {
    slug: 'maison',
    keywords: ['ventilateur', 'coffre fort', 'thermos', 'glaciere', 'menage', 'cuisine', 'fer a repasser', 'radiateur']
  },
  {
    slug: 'outillage-a-main',
    keywords: [
      'pince', 'cle', 'cles', 'tournevis', 'marteau', 'maillet', 'massette', 'serre joint', 'extracteur', 'burin', 'lime',
      'douille', 'cliquet', 'griffe', 'pied de biche', 'arrache', 'riveteuse', 'pistolet', 'agrafeuse', 'embout', 'jeu de rallonge', 'masse$', 'barre', 'cardan', 'platoir', 'adaptateur', 'broche',
      'outillage', 'outil', 'truelle', 'taloche', 'grattoir', 'pointe', 'chasse', 'tenaille', 'tricoise', 'ciseaux'
    ]
  }
]

const FALLBACK_CATEGORY = 'outillage-a-main'

const compiledRules = categoryRules.map((rule) => ({
  regexes: rule.keywords.map((keyword) => {
    const exact = keyword.endsWith('$')
    const body = (exact ? keyword.slice(0, -1) : keyword).replace(/ /g, '\\s+')
    return new RegExp(`(?:^|\\s)${body}${exact ? '(?=\\s|$)' : ''}`)
  }),
  slug: rule.slug
}))

function earliestMatch(text: string): string | undefined {
  let best: { index: number; length: number; slug: string } | undefined

  for (const rule of compiledRules) {
    for (const regex of rule.regexes) {
      const match = regex.exec(text)
      if (!match) continue
      const index = match.index
      // Earliest wins; on a tie, prefer the longer (more specific) keyword.
      if (!best || index < best.index || (index === best.index && match[0].length > best.length)) {
        best = { index, length: match[0].length, slug: rule.slug }
      }
    }
  }

  return best?.slug
}

export function classifyCategory(title: string, productType: string): string {
  return earliestMatch(normalizeText(title)) ?? earliestMatch(normalizeText(productType)) ?? FALLBACK_CATEGORY
}

/** e.g. "Sécateur sans fil TOTAL TSSLI202581 – 20 V" → "TSSLI202581" */
export function extractManufacturerReference(title: string): string | undefined {
  const afterBrand = /\bTOTAL\s+([A-Z]{1,8}[0-9][A-Z0-9.-]{2,})\b/.exec(title)
  if (afterBrand) return afterBrand[1]

  const anyRef = /\b(T[A-Z]{1,7}[0-9]{3,}[A-Z0-9.-]*)\b/.exec(title)
  return anyRef?.[1]
}

const htmlEntities: Record<string, string> = {
  '&amp;': '&',
  '&apos;': "'",
  '&gt;': '>',
  '&lt;': '<',
  '&nbsp;': ' ',
  '&quot;': '"',
  '&#39;': "'"
}

function decodeEntities(value: string): string {
  return value
    .replace(/&(amp|apos|gt|lt|nbsp|quot|#39);/g, (entity) => htmlEntities[entity] ?? entity)
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
}

function stripEmoji(value: string): string {
  return value.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{20E3}]/gu, '').replace(/\s+/g, ' ').trim()
}

/** Lines mentioning the source shop are dropped: they'd be false on Amous. */
const sourceShopPattern = /(ce produit provient|totaltunisia|total tools tunisia|station d'outils|site officiel)/i

export function htmlToText(html: string): string {
  const text = decodeEntities(
    html
      .replace(/<\s*br\s*\/?>/gi, '\n')
      .replace(/<\s*li[^>]*>/gi, '\n• ')
      .replace(/<\s*\/(p|div|h[1-6]|ul|ol|li|tr)\s*>/gi, '\n')
      .replace(/<\s*(h[1-6])[^>]*>/gi, '\n\n')
      .replace(/<[^>]+>/g, '')
  )

  return text
    .split('\n')
    .map((line) => stripEmoji(line))
    .filter((line) => line !== '•' && !sourceShopPattern.test(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    // keep bullet lists tight: no blank line between consecutive bullets
    .replace(/\n\n(?=• )/g, '\n')
    .replace(/(• [^\n]*)\n(?!• |\n)/g, '$1\n\n')
    .trim()
}

/**
 * Pulls "Label: value" bullet points out of the "Spécifications techniques"
 * section of the description, if present.
 */
export function extractTechnicalAttributes(html: string): Array<{ label: string; value: string }> {
  const sectionMatch = /sp[ée]cifications?\s+techniques?[\s\S]*?<\/h\d>([\s\S]*?)(?:<h\d|$)/i.exec(html)
  if (!sectionMatch) return []

  const attributes: Array<{ label: string; value: string }> = []
  const itemRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi
  let item: RegExpExecArray | null

  while ((item = itemRegex.exec(sectionMatch[1])) && attributes.length < 20) {
    const text = stripEmoji(decodeEntities(item[1].replace(/<[^>]+>/g, '')))
    const separator = text.indexOf(':')
    if (separator <= 0) continue
    const label = text.slice(0, separator).trim()
    const value = text.slice(separator + 1).trim()
    if (label && value && label.length <= 80 && value.length <= 200) {
      attributes.push({ label, value })
    }
  }

  return attributes
}

function shortFrom(fullText: string): string {
  const firstParagraph = fullText.split('\n').find((line) => line.length > 30 && !line.startsWith('•')) ?? fullText
  const clean = stripEmoji(firstParagraph)
  if (clean.length <= 300) return clean
  const cut = clean.slice(0, 297)
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`
}

/** TND string ("390.000") → integer millimes (390000). */
export function priceToMillimes(value: string | null | undefined): number | undefined {
  if (!value) return undefined
  const amount = Number(value)
  return Number.isFinite(amount) ? Math.round(amount * 1000) : undefined
}

export function normalizeProduct(product: ShopifyProduct, origin = TOTAL_SOURCE_ORIGIN, skuPrefix = 'TOT'): NormalizedProduct {
  const variant = product.variants[0]
  const publicPrice = priceToMillimes(variant?.price) ?? 0
  const compareAt = priceToMillimes(variant?.compare_at_price)
  const html = product.body_html ?? ''
  const fullDescription = htmlToText(html)
  const manufacturerReference = extractManufacturerReference(product.title)
  const name = product.title.replace(/\s+/g, ' ').trim()

  return {
    available: product.variants.some((entry) => entry.available),
    categorySlug: classifyCategory(product.title, product.product_type),
    fullDescription,
    images: [...product.images]
      .sort((a, b) => a.position - b.position)
      .slice(0, 8)
      .map((image) => ({ id: image.id, url: image.src })),
    manufacturerReference,
    name,
    previousPrice: compareAt && compareAt > publicPrice ? compareAt : undefined,
    publicPrice,
    shortDescription: shortFrom(fullDescription) || name,
    sku: `${skuPrefix}-${manufacturerReference ?? variant?.sku ?? product.id}`.toUpperCase().slice(0, 60),
    slug: product.handle,
    sourceId: product.id,
    sourceUrl: `${origin}/products/${product.handle}`,
    technicalAttributes: extractTechnicalAttributes(html)
  }
}

/** SKUs must be unique in Amous; suffix collisions (-2, -3...). */
export function dedupeSkus(products: NormalizedProduct[]): NormalizedProduct[] {
  const seen = new Map<string, number>()

  return products.map((product) => {
    const count = (seen.get(product.sku) ?? 0) + 1
    seen.set(product.sku, count)
    return count === 1 ? product : { ...product, sku: `${product.sku}-${count}` }
  })
}
