// Spec Realtime — modul NETRAL (server-safe). Jangan taruh fungsi yang dipanggil
// dari server component di dalam modul "use client"; fungsi semacam ini harus
// tinggal di sini. Komponen client hanya memakai tipe/konstanta lewat impor.

export interface RealtimeChannelSpec {
  table: string;
  filter?: string;
}

/** Spec default untuk halaman dashboard (semua data yang relevan menurut keanggotaan). */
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