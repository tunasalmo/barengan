import { Skeleton } from "@/components/ui/skeleton";

export default function AuthLoading() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10" aria-busy="true">
      <span role="status" className="sr-only">Memuat halaman akun…</span>
      <Skeleton className="mb-6 h-8 w-36" />
      <div className="w-full max-w-sm rounded-card border border-line bg-surface p-6 shadow-card">
        <Skeleton className="mx-auto h-6 w-48" />
        <Skeleton className="mx-auto mt-2 h-4 w-64 max-w-full" />
        <div className="mt-7 flex flex-col gap-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="mt-2 h-10 w-full" />
        </div>
      </div>
    </div>
  );
}
