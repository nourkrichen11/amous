import Image from 'next/image'

import type { MediaItem } from '@/features/catalogue/types'
import { cn } from '@/lib/utils/cn'

type ProductImageProps = {
  className?: string
  image?: MediaItem
  /** Padding/extra classes on the <img>; defaults to a light inset. */
  imageClassName?: string
  name: string
  priority?: boolean
  sizes?: string
}

type ProductImageFallbackProps = {
  className?: string
  name: string
}

/** AMOUS-branded placeholder used whenever a product has no usable image. */
export function ProductImageFallback({ className, name }: ProductImageFallbackProps) {
  return (
    <div
      aria-label={`${name} — photo non disponible`}
      className={cn('flex h-full w-full flex-col items-center justify-center gap-2.5 bg-[var(--color-image-well)]', className)}
      role="img"
    >
      <span aria-hidden="true" className="relative block h-12 w-20 overflow-hidden rounded-[var(--radius-md)] bg-[var(--color-navy)] opacity-90">
        <Image alt="" className="scale-[1.55] object-contain" fill sizes="80px" src="/logo2.jpg" />
      </span>
      <span aria-hidden="true" className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
        Photo à venir
      </span>
    </div>
  )
}

export function ProductImage({ className, image, imageClassName, name, priority, sizes = '(max-width: 767px) 50vw, (max-width: 1279px) 33vw, 320px' }: ProductImageProps) {
  return (
    <div className={cn('relative aspect-[var(--product-image-ratio)] overflow-hidden rounded-[var(--radius-md)] bg-white', className)}>
      {image?.url ? (
        <Image
          alt={image.alt || name}
          // mix-blend-multiply melts the white studio background of supplier
          // photos into the card instead of showing a white box on grey.
          className={cn('h-full w-full object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-[1.04]', imageClassName ?? 'p-2 sm:p-3')}
          height={image.height || 480}
          priority={priority}
          sizes={sizes}
          src={image.url}
          width={image.width || 640}
        />
      ) : (
        <ProductImageFallback name={name} />
      )}
    </div>
  )
}
