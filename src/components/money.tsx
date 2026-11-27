import { cn } from "@/lib/utils";
import { formatRupiah } from "@/lib/domain/money";

/** Nominal Rupiah dengan angka tabular (PRD §11). */
export function Amount({
  value,
  className,
  signed = false,
}: {
  value: number;
  className?: string;
  signed?: boolean;
}) {
  const text = signed && value > 0 ? `+${formatRupiah(value)}` : formatRupiah(value);
  return <span className={cn("tabular-nums", className)}>{text}</span>;
}