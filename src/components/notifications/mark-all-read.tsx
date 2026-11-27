"use client";
import { useRouter } from "next/navigation";
import { markAllNotificationsReadAction } from "@/app/actions/misc";
import { Button } from "@/components/ui/button";

export function MarkAllRead() {
  const router = useRouter();
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={async () => {
        await markAllNotificationsReadAction();
        router.refresh();
      }}
    >
      Tandai semua dibaca
    </Button>
  );
}