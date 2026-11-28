"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Check } from "lucide-react";
import { markNotificationReadAction } from "@/app/actions/misc";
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

export function NotificationItem({ n }: { n: Notification }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const unread = !n.read_at;

  function markRead() {
    if (pending || !unread) return;
    startTransition(async () => {
      await markNotificationReadAction(n.id);
      router.refresh();
    });
  }

  const label = LABELS[n.type] ?? n.type.replace(/_/g, " ");

  return (
    <li className={cn("flex items-start gap-3 py-3", !unread && "opacity-60")}>
      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", unread ? "bg-primary" : "bg-line")} />
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm", unread ? "font-medium text-ink" : "text-ink-soft")}>{label}</p>
        <p className="mt-0.5 text-xs text-ink-soft">{formatDate(n.created_at)}</p>
        {n.link ? (
          <Link
            href={n.link}
            onClick={unread ? markRead : undefined}
            className="mt-1 inline-block text-xs font-medium text-primary-dark hover:underline"
          >
            Buka konteks →
          </Link>
        ) : null}
      </div>
      {unread ? (
        <button
          type="button"
          onClick={markRead}
          disabled={pending}
          className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-ink-soft hover:bg-background hover:text-ink disabled:opacity-50"
        >
          <Check className="size-3" aria-hidden /> Tandai dibaca
        </button>
      ) : null}
    </li>
  );
}