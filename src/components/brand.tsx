import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span className="flex size-7 items-center justify-center rounded-lg bg-primary-dark text-sm font-bold text-white">
        B
      </span>
      <span className="text-lg font-bold tracking-tight text-ink">Barengan</span>
    </span>
  );
}