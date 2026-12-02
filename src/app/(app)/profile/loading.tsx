import { Skeleton } from "@/components/ui/skeleton";

export default function ProfileLoading() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6" aria-busy="true">
      <span role="status" className="sr-only">Memuat profil…</span>
      <section className="rounded-card border border-line bg-surface">
        <div className="flex flex-col items-center gap-4 p-5 sm:flex-row sm:gap-5">
          <Skeleton className="size-24 shrink-0 rounded-full" />
          <div className="flex w-full flex-col items-center sm:items-start">
            <Skeleton className="h-7 w-48 max-w-full" />
            <Skeleton className="mt-2 h-4 w-56 max-w-full" />
            <Skeleton className="mt-2 h-3 w-36" />
          </div>
        </div>
      </section>

      <section className="rounded-card border border-line bg-surface p-5">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="mt-2 h-4 w-64 max-w-full" />
        <Skeleton className="mt-5 h-4 w-28" />
        <Skeleton className="mt-2 h-10 w-full" />
        <Skeleton className="mt-4 h-4 w-20" />
        <Skeleton className="mt-2 h-10 w-full" />
        <div className="mt-5 flex justify-end">
          <Skeleton className="h-9 w-36" />
        </div>
      </section>

      <section className="rounded-card border border-line bg-surface p-5">
        <Skeleton className="h-6 w-36" />
        <Skeleton className="mt-2 h-4 w-60 max-w-full" />
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-2 h-3 w-52 max-w-full" />
          </div>
          <Skeleton className="h-9 w-36" />
        </div>
      </section>
    </div>
  );
}
