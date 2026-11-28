import { BellOff } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { MarkAllRead } from "@/components/notifications/mark-all-read";
import { NOTIFICATIONS_REALTIME, RealtimeRefresh } from "@/components/realtime-refresh";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/data";
import { formatDate } from "@/lib/utils";
import type { Notification } from "@/lib/types";

export const metadata = { title: "Notifikasi" };

export default async function NotificationsPage() {
  const profile = await getCurrentProfile();
  const supabase = createClient();
  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", profile?.id ?? "")
    .order("created_at", { ascending: false })
    .limit(50);
  const items = (data as Notification[]) ?? [];
  const unread = items.filter((n) => !n.read_at).length;

  return (
    <div className="mx-auto max-w-2xl">
      <RealtimeRefresh spec={NOTIFICATIONS_REALTIME} />
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Notifikasi {unread > 0 ? <span className="text-ink-soft">({unread} baru)</span> : null}</CardTitle>
          {unread > 0 ? <MarkAllRead /> : null}
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <EmptyState icon={BellOff} title="Belum ada notifikasi" description="Aktivitas plan kamu akan muncul di sini." />
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {items.map((n) => (
                <li key={n.id} className="flex items-start gap-3 py-3">
                  <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read_at ? "bg-line" : "bg-primary"}`} />
                  <div className="flex-1">
                    <p className="text-sm text-ink">{n.type.replace(/_/g, " ")}</p>
                    <p className="text-xs text-ink-soft">{formatDate(n.created_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}