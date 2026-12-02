import { Skeleton } from "@/components/ui/skeleton";

export default function NotificationsLoading() {
  return (
    <div className="mx-auto max-w-2xl" aria-busy="true">
      <span role="status" className="sr-only">Memuat notifikasi…</span>
      <section className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
        <header className="flex items-center justify-between gap-4 border-b border-line p-5">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-8 w-36" />
        </header>
        <ul className="divide-y divide-line px-5">
          {Array.from({ length: 6 }, (_, index) => (
            <li key={index} className="flex items-start gap-3 py-4">
              <Skeleton className="mt-1 size-2 shrink-0 rounded-full" />
              <div className="flex-1">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="mt-2 h-3 w-24" />
              </div>
              <Skeleton className="h-7 w-24" />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
