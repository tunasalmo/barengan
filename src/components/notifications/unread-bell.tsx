"use client";
import Link from "next/link";
import { Bell } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Badge notifikasi unread yang hidup selama sesi terbuka: berlangganan
 * `notifications` milik pengguna lalu menghitung ulang jumlah unread, tanpa
 * `router.refresh()` sehingga halaman yang sedang dibuka tidak ikut dimuat ulang.
 *
 * RLS tetap membatasi baris yang dikirim Realtime; filter user_id hanya
 * mempersempit channel. Saat tab kembali aktif, jumlah dihitung ulang sebagai
 * jaring pengaman bila koneksi Realtime sempat terputus.
 */
export function UnreadBell({ userId, initialCount }: { userId: string; initialCount: number }) {
  const [count, setCount] = useState(initialCount);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setCount(initialCount);
  }, [initialCount]);

  useEffect(() => {
    const supabase = createClient();

    async function recount() {
      const { count: fresh, error } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .is("read_at", null);
      if (!error && typeof fresh === "number") setCount(fresh);
    }

    function schedule() {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(recount, 300);
    }

    const channel = supabase
      .channel(`unread-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        schedule,
      )
      .subscribe();

    function onVisible() {
      if (document.visibilityState === "visible") schedule();
    }
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      document.removeEventListener("visibilitychange", onVisible);
      supabase.removeChannel(channel);
    };
  }, [userId]);

  return (
    <Link
      href="/notifications"
      className="relative rounded-md p-2 text-ink-soft hover:bg-background hover:text-ink"
      aria-label={`Notifikasi${count > 0 ? ` (${count} baru)` : ""}`}
    >
      <Bell className="size-5" />
      {count > 0 ? (
        <span
          aria-live="polite"
          className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold leading-none text-white"
        >
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </Link>
  );
}
