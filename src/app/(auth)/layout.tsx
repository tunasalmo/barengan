import Link from "next/link";
import { Logo } from "@/components/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <Link href="/" className="mb-6">
        <Logo />
      </Link>
      <div className="w-full max-w-sm">{children}</div>
      <p className="mt-8 max-w-sm text-center text-xs text-ink-soft">
        Barengan mencatat keuangan bersama secara transparan. Aplikasi ini bukan dompet digital
        dan tidak memindahkan uang.
      </p>
    </div>
  );
}