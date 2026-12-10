import { Skeleton } from '@/components/ui/Skeleton'

export default function BrandsLoading() {
  return (
    <main className="bg-[var(--color-background)] pb-8 lg:pb-12">
      <div className="border-b border-[var(--color-border)] bg-white">
        <div className="container-catalog pb-6 pt-4 sm:pb-8 sm:pt-5 lg:pb-10">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-7 h-3 w-28" />
          <Skeleton className="mt-3 h-10 w-64" />
          <Skeleton className="mt-3 h-5 w-full max-w-2xl" />
          <div className="mt-5 flex gap-3">
            <Skeleton className="h-9 w-28 rounded-full" />
            <Skeleton className="h-9 w-32 rounded-full" />
            <Skeleton className="h-9 w-32 rounded-full" />
          </div>
        </div>
      </div>
      <div aria-busy="true" className="container-catalog mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:mt-8 lg:grid-cols-3 lg:gap-5" role="status">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton className="h-[300px] rounded-[var(--radius-lg)]" key={index} />
        ))}
      </div>
    </main>
  )
}
