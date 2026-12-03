"use client";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { markAllNotificationsReadAction } from "@/app/actions/misc";
import { Button } from "@/components/ui/button";
import { useRefreshTransition } from "@/components/refresh-feedback";

export function MarkAllRead() {
  const { isRefreshing, refresh } = useRefreshTransition();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function markAllRead() {
    if (pending || isRefreshing) return;
    setError(null);
    setPending(true);
    try {
      const result = await markAllNotificationsReadAction();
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

  return (
    <div className="flex flex-col items-end gap-1">
      <Button variant="ghost" size="sm" onClick={markAllRead} disabled={pending || isRefreshing} aria-busy={pending || isRefreshing}>
        {pending || isRefreshing ? <Loader2 className="animate-spin" aria-hidden /> : null}
        {isRefreshing ? "Memperbarui…" : pending ? "Menandai…" : "Tandai semua dibaca"}
      </Button>
      {error ? <p role="alert" className="text-right text-xs text-danger">{error}</p> : null}
    </div>
  );
}