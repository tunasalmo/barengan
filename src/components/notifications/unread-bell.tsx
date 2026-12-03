"use client";
import Link from "next/link";
import { Bell } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { markNotificationReadAction } from "@/app/actions/misc";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/utils";
import type { Notification } from "@/lib/types";
import { notificationLabel } from "@/components/notifications/notification-item";

type NotificationPreview = Pick<Notification, "id" | "type" | "link" | "read_at" | "created_at">;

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
  const [previewOpen, setPreviewOpen] = useState(false);
  const [preview, setPreview] = useState<NotificationPreview[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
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

  useEffect(() => {
    if (!previewOpen) return;
    let active = true;

    async function loadPreview() {
      setPreviewLoading(true);
      setPreviewError(null);
      const supabase = createClient();
      const { data, error } = await supabase
        .from("notifications")
        .select("id, type, link, read_at, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(5);

      if (!active) return;
      if (error) {
        setPreviewError("Preview notifikasi gagal dimuat.");
      } else {
        setPreview((data ?? []) as NotificationPreview[]);
      }
      setPreviewLoading(false);
    }

    void loadPreview();
    return () => {
      active = false;
    };
  }, [previewOpen, userId]);

  return (
    <div
      ref={containerRef}
      className="relative"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setPreviewOpen(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") setPreviewOpen(false);
      }}
      onFocusCapture={(event) => {
        if (event.target instanceof HTMLElement && event.target.matches(":focus-visible")) {
          setPreviewOpen(true);
        }
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPreviewOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") setPreviewOpen(false);
      }}
    >
      <Link
        href="/notifications"
        onClick={() => setPreviewOpen(false)}
        className="relative block rounded-md p-2 text-ink-soft hover:bg-background hover:text-ink"
        aria-label={`Notifikasi${count > 0 ? ` (${count} baru)` : ""}`}
        aria-controls="notification-preview"
        aria-expanded={previewOpen}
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

      {previewOpen ? (
        <div
          id="notification-preview"
          role="region"
          aria-label="Preview notifikasi terbaru"
          className="absolute right-0 top-full z-50 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-line bg-surface shadow-pop"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <p className="text-sm font-semibold text-ink">Notifikasi terbaru</p>
            <Link href="/notifications" className="shrink-0 text-xs font-medium text-primary-dark hover:underline">
              Lihat semua
            </Link>
          </div>
          {previewLoading ? (
            <p className="px-4 py-5 text-sm text-ink-soft">Memuat notifikasi…</p>
          ) : previewError ? (
            <p role="status" className="px-4 py-5 text-sm text-danger">{previewError}</p>
          ) : preview.length === 0 ? (
            <p className="px-4 py-5 text-sm text-ink-soft">Belum ada notifikasi.</p>
          ) : (
            <ul className="max-h-80 divide-y divide-line overflow-y-auto overscroll-auto">
              {preview.map((item) => (
                <li key={item.id}>
                  <Link
                    href={item.link ?? "/notifications"}
                    onClick={() => {
                      if (!item.read_at) void markNotificationReadAction(item.id);
                    }}
                    className="flex items-start gap-3 px-4 py-3 hover:bg-background"
                  >
                    <span className={`mt-1.5 size-2 shrink-0 rounded-full ${item.read_at ? "bg-line" : "bg-primary"}`} />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm ${item.read_at ? "text-ink-soft" : "font-medium text-ink"}`}>
                        {notificationLabel(item.type)}
                      </span>
                      <time dateTime={item.created_at} className="mt-0.5 block text-xs text-ink-soft">
                        {formatDate(item.created_at)}
                      </time>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
