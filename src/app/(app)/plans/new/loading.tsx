import { Skeleton } from "@/components/ui/skeleton";

export default function NewPlanLoading() {
  return (
    <div className="mx-auto w-full max-w-2xl" aria-busy="true">
      <span role="status" className="sr-only">Memuat formulir plan…</span>
      <Skeleton className="h-8 w-40" />
      <Skeleton className="mt-2 h-4 w-80 max-w-full" />

      <div className="mt-6 flex flex-col gap-5 rounded-card border border-line bg-surface p-5 shadow-card">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-24 w-full" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>
        <div className="rounded-lg border border-line p-4">
          <Skeleton className="h-5 w-36" />
          <div className="mt-4 flex flex-col gap-3">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="flex items-center gap-3">
                <Skeleton className="h-10 flex-1" />
                <Skeleton className="h-10 w-32" />
              </div>
            ))}
          </div>
          <Skeleton className="mt-4 h-5 w-40" />
        </div>
        <Skeleton className="h-10 w-36 self-end" />
      </div>
    </div>
  );
}
