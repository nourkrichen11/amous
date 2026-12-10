'use client'

import { useState } from 'react'

import type { MediaItem } from '@/features/catalogue/types'
import { cn } from '@/lib/utils/cn'
import { ProductImage } from '@/components/product/ProductImage'

type ProductGalleryProps = {
  badge?: string
  images: MediaItem[]
  name: string
}

/** Main image + clickable thumbnails (up to 8, the product's max). */
export function ProductGallery({ badge, images, name }: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const active = images[activeIndex] ?? images[0]

  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row">
      {images.length > 1 ? (
        <ul aria-label="Photos du produit" className="flex gap-2 overflow-x-auto sm:w-20 sm:flex-col sm:overflow-visible" role="list">
          {images.map((image, index) => (
            <li className="shrink-0" key={String(image.id)}>
              <button
                aria-current={index === activeIndex}
                aria-label={`Photo ${index + 1}`}
                className={cn(
                  'block w-16 overflow-hidden rounded-[var(--radius-md)] border bg-white transition-colors sm:w-20',
                  index === activeIndex ? 'border-[var(--color-navy)] ring-1 ring-[var(--color-navy)]' : 'border-[var(--color-border)] hover:border-slate-400'
                )}
                onClick={() => setActiveIndex(index)}
                onMouseEnter={() => setActiveIndex(index)}
                type="button"
              >
                <ProductImage image={image} imageClassName="p-1" name={name} sizes="80px" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="group relative flex-1 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white">
        <ProductImage
          image={active}
          imageClassName="p-6 sm:p-10 group-hover:scale-[1.06]"
          name={name}
          priority
          sizes="(max-width: 1023px) 100vw, 640px"
        />
        {badge ? (
          <span className="absolute start-4 top-4 inline-flex h-7 items-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-2.5 text-xs font-bold uppercase tracking-wide text-white">
            {badge}
          </span>
        ) : null}
      </div>
    </div>
  )
}
