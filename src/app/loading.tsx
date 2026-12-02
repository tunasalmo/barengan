import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="mx-auto flex min-h-screen max-w-app items-center justify-center px-4 py-10">
      <div
        role="status"
        aria-busy="true"
        className="w-full max-w-md rounded-card border border-line bg-surface p-6 shadow-card"
      >
        <span className="sr-only">Memuat halaman…</span>
        <Skeleton className="mx-auto h-8 w-36" />
        <Skeleton className="mx-auto mt-5 h-6 w-52" />
        <Skeleton className="mx-auto mt-2 h-4 w-64 max-w-full" />
        <div className="mt-7 flex flex-col gap-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="mt-2 h-10 w-full" />
        </div>
      </div>
    </main>
  );
}
