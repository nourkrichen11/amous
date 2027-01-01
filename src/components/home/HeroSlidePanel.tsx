import Image from 'next/image'

import type { HeroSlide } from '@/features/homepage/types'

type HeroSlidePanelProps = {
  asH1?: boolean
  priority?: boolean
  slide: HeroSlide
}

// Animated banner on desktop; phones get the still mobile version (the animation would be too small there).
const DEFAULT_HERO = '/hero-amous-bricostar-animated.svg'
const DEFAULT_HERO_MOBILE = '/hero-amous-bricostar-mobile.png'

/** The seeded slide (and any slide still using the pre-rebrand banner) shows the Amous BricoStar banner. */
function isDefaultHero(src?: string) {
  return !src || src.endsWith('/hero1.jpg') || src.includes('hero-amous-bricostar')
}

function getHeroImageSrc(src: string | undefined, variant: 'desktop' | 'mobile') {
  if (isDefaultHero(src)) {
    return variant === 'mobile' ? DEFAULT_HERO_MOBILE : DEFAULT_HERO
  }

  return src as string
}

export function HeroSlidePanel({ asH1 = false, priority = false, slide }: HeroSlidePanelProps) {
  void asH1
  const mobileImage = slide.mobileImage || slide.desktopImage
  const mobileSrc = getHeroImageSrc(mobileImage.url, 'mobile')
  const desktopSrc = getHeroImageSrc(slide.desktopImage.url, 'desktop')
  const mobilePosition = mobileSrc === DEFAULT_HERO_MOBILE ? 'object-center' : 'object-[62%_center]'

  return (
    <article className="w-full overflow-hidden bg-slate-100">
      <div className="relative h-[220px] sm:hidden">
        <Image
          alt={mobileImage.alt || slide.desktopImage.alt || slide.title}
          className={`object-cover ${mobilePosition}`}
          fill
          loading={priority ? 'eager' : 'lazy'}
          priority={priority}
          sizes="100vw"
          src={mobileSrc}
          unoptimized
        />
      </div>
      <div className={`relative hidden aspect-[16/5] w-full sm:block ${desktopSrc === DEFAULT_HERO ? 'bg-[linear-gradient(90deg,var(--color-navy)_50%,var(--color-navy-mid)_50%)]' : 'bg-slate-100'}`}>
        <Image
          alt={slide.desktopImage.alt || slide.title}
          className="object-contain object-center"
          fill
          loading={priority ? 'eager' : 'lazy'}
          priority={priority}
          sizes="100vw"
          src={desktopSrc}
          unoptimized
        />
      </div>
    </article>
  )
}
