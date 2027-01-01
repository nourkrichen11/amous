import { ProductGridSkeleton } from '@/components/product/ProductGridSkeleton'

export default function BonsPlansLoading() {
  return (
    <main className="bg-[var(--color-background)] pb-8 pt-4 sm:pt-5 lg:pb-12">
      <div className="container-catalog">
        <div className="h-4 w-40 animate-pulse rounded bg-slate-200" />
        <div className="mt-3 h-9 w-56 animate-pulse rounded bg-slate-200" />
        <div className="mt-5 h-20 animate-pulse rounded-lg bg-slate-200" />
        <div className="mt-7 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div className="h-36 animate-pulse rounded-lg bg-slate-200" key={index} />
          ))}
        </div>
        <div className="mt-7 grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div className="hidden h-[620px] animate-pulse rounded-lg bg-slate-200 lg:block" />
          <div>
            <div className="mb-5 h-16 animate-pulse rounded-lg bg-slate-200" />
            <ProductGridSkeleton />
          </div>
        </div>
      </div>
    </main>
  )
}
