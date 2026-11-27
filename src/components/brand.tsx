import Image from "next/image";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Image
      src="/logo.png"
      alt="Barengan"
      width={3304}
      height={768}
      className={cn("h-7 w-auto", className)}
    />
  );
}