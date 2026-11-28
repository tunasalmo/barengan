"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export interface RealtimeChannelSpec {
  table: string;
  filter?: string;
}

/** Spec default untuk halaman dashboard (semua data yang —menurut keanggotaan— relevan). */
export const DASHBOARD_REALTIME: RealtimeChannelSpec[] = [
  { table: "plans" },
  { table: "plan_members" },
  { table: "contributions" },
  { table: "expenses" },
  { table: "settlements" },
  { table: "notifications" },
];

/** Spec untuk halaman notifikasi. */
export const NOTIFICATIONS_REALTIME: RealtimeChannelSpec[] = [
  { table: "notifications" },
];

/** Spec untuk halaman detail sebuah plan (filter by plan_id). */
export function planRealtimeSpec(planId: string): RealtimeChannelSpec[] {
  return [
    { table: "plans", filter: `id=eq.${planId}` },
    { table: "plan_members", filter: `plan_id=eq.${planId}` },
    { table: "contributions", filter: `plan_id=eq.${planId}` },
    { table: "expenses", filter: `plan_id=eq.${planId}` },
    { table: "settlements", filter: `plan_id=eq.${planId}` },
    { table: "notifications" },
  ];
}

/**
 * Berlangganan perubahan tabel dan me-refresh halaman (debounce 400 ms) supaya
 * saldo/notifikasi selalu up-to-date tanpa refresh manual. RLS tetap membatasi
 * baris yang diterima per pengguna.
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