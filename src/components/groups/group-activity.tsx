"use client";

import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import type { GroupActivityItem, GroupMember } from "@/lib/types";

type ActivityFilter = "all" | "members" | "plans" | "settings";

const labels: Record<string, string> = {
  group_created: "Grup dibuat",
  group_updated: "Informasi grup diperbarui",
  group_archived: "Grup diarsipkan",
  group_member_joined: "Anggota bergabung",
  group_left: "Anggota keluar",
  group_member_removed: "Anggota dikeluarkan",
  group_member_role_changed: "Peran anggota diubah",
  invitation_created: "Tautan undangan dibuat",
  plan_created: "Plan dibuat",
  plan_updated: "Informasi plan diperbarui",
  budget_updated: "Budget plan diperbarui",
  targets_updated: "Target kontribusi plan diperbarui",
  status_changed: "Status plan diubah",
  member_joined: "Anggota bergabung ke plan",
  member_left: "Anggota keluar dari plan",
  member_removed: "Anggota dikeluarkan dari plan",
  ownership_transferred: "Kepemilikan plan dipindahkan",
};

function category(action: string): Exclude<ActivityFilter, "all"> {
  if (["group_updated", "group_archived", "group_created", "invitation_created"].includes(action)) return "settings";
  if (action.startsWith("group_member") || action === "group_left" || action.startsWith("member_")) return "members";
  return "plans";
}

export function GroupActivity({
  activity,
  members,
}: {
  activity: GroupActivityItem[];
  members: GroupMember[];
}) {
  const [filter, setFilter] = useState<ActivityFilter>("all");
  const filteredActivity = useMemo(
    () => activity.filter((item) => filter === "all" || category(item.action) === filter),
    [activity, filter],
  );
  const memberNames = new Map(members.map((member) => [member.user_id, member.profile?.full_name ?? "Anggota"]));

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-ink">Aktivitas grup</h2>
        <Select
          aria-label="Filter aktivitas grup"
          value={filter}
          onChange={(event) => setFilter(event.target.value as ActivityFilter)}
          className="w-full sm:w-48"
        >
          <option value="all">Semua aktivitas</option>
          <option value="members">Anggota</option>
          <option value="plans">Plan</option>
          <option value="settings">Pengaturan</option>
        </Select>
      </div>
      <Card>
        <CardContent className="p-0">
          {filteredActivity.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-ink-soft">Belum ada aktivitas pada kategori ini.</p>
          ) : (
            <ol className="max-h-[22.5rem] overflow-y-auto overscroll-contain px-5">
              {filteredActivity.map((item) => (
                <li key={item.event_id} className="flex min-h-16 flex-col justify-center gap-1 border-b border-line py-2 last:border-0 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-medium text-ink">{labels[item.action] ?? item.action.replace(/_/g, " ")}</p>
                    <p className="text-xs text-ink-soft">{item.actor_id ? memberNames.get(item.actor_id) ?? "Anggota plan" : "Sistem"}</p>
                  </div>
                  <time dateTime={item.created_at} className="shrink-0 text-xs text-ink-soft">
                    {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.created_at))}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
