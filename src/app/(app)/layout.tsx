import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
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

  return <AppShell profile={profile} unreadCount={unread}>{children}</AppShell>;
}