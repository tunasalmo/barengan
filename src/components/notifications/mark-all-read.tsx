"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { markAllNotificationsReadAction } from "@/app/actions/misc";
import { Button } from "@/components/ui/button";

export function MarkAllRead() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function markAllRead() {
    if (pending) return;
    setError(null);
    startTransition(async () => {
      const result = await markAllNotificationsReadAction();
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button variant="ghost" size="sm" onClick={markAllRead} disabled={pending} aria-busy={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
        {pending ? "Menandai…" : "Tandai semua dibaca"}
      </Button>
      {error ? <p role="alert" className="text-right text-xs text-danger">{error}</p> : null}
    </div>
  );
}