"use client";
import { useCallback, useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRefreshTransition } from "@/components/refresh-feedback";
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
  const { isRefreshing, refresh } = useRefreshTransition();
  const specRef = useRef(spec);
  specRef.current = spec;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshPendingRef = useRef(false);
  const queuedRefreshRef = useRef(false);

  const refreshOnce = useCallback(() => {
    if (refreshPendingRef.current) {
      queuedRefreshRef.current = true;
      return;
    }
    refreshPendingRef.current = true;
    refresh(null);
  }, [refresh]);

  useEffect(() => {
    refreshPendingRef.current = isRefreshing;
    if (!isRefreshing && queuedRefreshRef.current) {
      queuedRefreshRef.current = false;
      refreshOnce();
    }
  }, [isRefreshing, refreshOnce]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(`rt-${crypto.randomUUID()}`);
    for (const s of specRef.current) {
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table: s.table, filter: s.filter },
        () => {
          if (timerRef.current) clearTimeout(timerRef.current);
          timerRef.current = setTimeout(refreshOnce, 400);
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
  }, [refreshOnce]);

  return null;
}