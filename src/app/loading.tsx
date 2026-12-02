import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="flex min-h-screen flex-col" aria-busy="true">
      <span role="status" className="sr-only">Memuat Barengan…</span>
      <header className="h-16 border-b border-line bg-surface">
        <div className="mx-auto flex h-full max-w-app items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-md" />
            <Skeleton className="h-7 w-32" />
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-full" />
            <Skeleton className="size-9 rounded-full" />
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-app flex-1">
        <aside
          aria-hidden="true"
          className="hidden w-60 shrink-0 border-r border-line bg-surface px-3 py-5 md:block"
        >
          <div className="flex flex-col gap-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
          <Skeleton className="my-5 h-px w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="mt-2 h-10 w-full" />
        </aside>

        <main className="min-w-0 flex-1 px-4 py-8">
          <div className="flex flex-col gap-8">
            <div>
              <Skeleton className="h-8 w-48" />
              <Skeleton className="mt-2 h-4 w-72 max-w-full" />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="rounded-card border border-line bg-surface p-5 shadow-card">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="mt-2 h-7 w-32" />
                </div>
              ))}
            </div>
            <section>
              <Skeleton className="mb-3 h-4 w-28" />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }, (_, index) => (
                  <div key={index} className="rounded-card border border-line bg-surface p-5 shadow-card">
                    <Skeleton className="h-5 w-2/3" />
                    <Skeleton className="mt-4 h-4 w-full" />
                    <Skeleton className="mt-2 h-4 w-4/5" />
                    <Skeleton className="mt-5 h-2 w-full" />
                    <Skeleton className="mt-5 h-9 w-28" />
                  </div>
                ))}
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
