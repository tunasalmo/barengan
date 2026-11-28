import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell } from "lucide-react";
import { Logo } from "@/components/brand";
import { UserMenu } from "@/components/user-menu";
import { getCurrentProfile, getUnreadNotificationsCount } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  const unread = await getUnreadNotificationsCount();
  if (!profile) {
    // Sesi ada tetapi profil tidak terbaca. Jangan hanya redirect ke /login:
    // middleware akan mengirim pengguna ber-sesi kembali ke /dashboard (redirect loop).
    // Bersihkan sesi lalu minta login ulang dengan penanda error.
    const supabase = createClient();
    await supabase.auth.signOut();
    redirect("/login?error=profile");
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-app items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-6">
            <Link href="/dashboard"><Logo /></Link>
            <nav className="hidden items-center gap-1 sm:flex">
              <Link href="/dashboard" className="rounded-md px-3 py-2 text-sm font-medium text-ink-soft hover:bg-background hover:text-ink">Dashboard</Link>
              <Link href="/plans" className="rounded-md px-3 py-2 text-sm font-medium text-ink-soft hover:bg-background hover:text-ink">Plan</Link>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/notifications"
              className="relative rounded-md p-2 text-ink-soft hover:bg-background hover:text-ink"
              aria-label={`Notifikasi${unread > 0 ? ` (${unread} baru)` : ""}`}
            >
              <Bell className="size-5" />
              {unread > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold leading-none text-white">
                  {unread > 99 ? "99+" : unread}
                </span>
              ) : null}
            </Link>
            <UserMenu profile={profile} />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-app flex-1 px-4 py-8">{children}</main>
    </div>
  );
}