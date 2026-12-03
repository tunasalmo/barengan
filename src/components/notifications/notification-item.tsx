"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { markNotificationReadAction } from "@/app/actions/misc";
import { useRefreshTransition } from "@/components/refresh-feedback";
import { cn, formatDate } from "@/lib/utils";
import type { Notification } from "@/lib/types";

const LABELS: Record<string, string> = {
  contribution_recorded: "Setoran baru dicatat",
  contribution_verified: "Setoran kamu diverifikasi",
  contribution_rejected: "Setoran kamu ditolak",
  expense_recorded: "Pengeluaran baru dicatat",
  settlement_recorded: "Transfer pelunasan dicatat",
  settlement_confirmed: "Transfer pelunasan dikonfirmasi",
  member_joined: "Anggota baru bergabung",
  removed_from_plan: "Kamu dikeluarkan dari plan",
  ownership_received: "Kepemilikan plan berpindah ke kamu",
  plan_status_changed: "Status plan berubah",
  budget_changed: "Anggaran plan diubah",
  targets_changed: "Target kontribusi diubah",
};

export function notificationLabel(type: string): string {
  return LABELS[type] ?? type.replace(/_/g, " ");
}

export function NotificationItem({ n }: { n: Notification }) {
  const { isRefreshing, refresh } = useRefreshTransition();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unread = !n.read_at;

  async function markRead() {
    if (pending || isRefreshing || !unread) return;
    setPending(true);
    setError(null);
    try {
      const result = await markNotificationReadAction(n.id);
      if (result.error) {
        setError(result.error);
        return;
      }
      refresh();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Gagal menandai notifikasi.");
    } finally {
      setPending(false);
    }
  }

  const label = notificationLabel(n.type);

  return (
    <li className={cn("flex items-start gap-3 py-3", !unread && "opacity-60")}>
      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", unread ? "bg-primary" : "bg-line")} />
      <div className="min-w-0 flex-1 break-words">
        <p className={cn("text-sm hover:underline", unread ? "font-medium text-ink" : "text-ink-soft")}>
          {n.link ? (
            <Link href={n.link} onClick={unread ? markRead : undefined} className="text-inherit">
              {label}
            </Link>
          ) : (
            label
          )}
        </p>
        <p className="mt-0.5 text-xs text-ink-soft">{formatDate(n.created_at)}</p>
      </div>
      {unread ? (
        <button
          type="button"
          onClick={markRead}
          disabled={pending || isRefreshing}
          aria-busy={pending || isRefreshing}
          className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-ink-soft hover:bg-background hover:text-ink disabled:opacity-50"
        >
          {pending || isRefreshing ? <Loader2 className="size-3 animate-spin" aria-hidden /> : <Check className="size-3" aria-hidden />}
          {isRefreshing ? "Memperbarui…" : pending ? "Memproses…" : "Tandai dibaca"}
        </button>
      ) : null}
      {error ? <p role="alert" className="text-xs text-danger">{error}</p> : null}
    </li>
  );
}