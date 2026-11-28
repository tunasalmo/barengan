"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { RealtimeChannelSpec } from "@/lib/realtime";

export type { RealtimeChannelSpec } from "@/lib/realtime";

/**
 * Berlangganan perubahan tabel dan me-refresh halaman (debounce 400 ms) supaya
 * saldo/notifikasi selalu up-to-date tanpa refresh manual. RLS tetap membatasi
 * baris yang diterima per pengguna.
 *
 * Spec (DASHBOARD_REALTIME, NOTIFICATIONS_REALTIME, planRealtimeSpec) didefinisikan
 * di `src/lib/realtime.ts` karena fungsi tersebut dipanggil dari server component.
 */
export function RealtimeRefresh({ spec }: { spec: RealtimeChannelSpec[] }) {
  const router = useRouter();
  const specRef = useRef(spec);
  specRef.current = spec;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(`rt-${crypto.randomUUID()}`);
    for (const s of specRef.current) {
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table: s.table, filter: s.filter },
        () => {
          if (timerRef.current) clearTimeout(timerRef.current);
          timerRef.current = setTimeout(() => router.refresh(), 400);
        },
      );
    }
    channel.subscribe();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      supabase.removeChannel(channel);
    };
    // Berlangganan sekali saat mount; gunakan key di induk untuk remount saat konteks berubah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  return null;
}