"use client";

import { useEffect, useState } from "react";
import { useFormState } from "react-dom";
import { LogOut, UserRoundX } from "lucide-react";
import { groupOperationAction, type GroupActionState } from "@/app/actions/groups";
import { SubmitButton } from "@/components/auth/submit-button";
import { RefreshButton, useRefreshTransition } from "@/components/refresh-feedback";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import type { GroupMember } from "@/lib/types";
import { formatDate } from "@/lib/utils";

const initial: GroupActionState = { error: null };
type PendingOperation = { op: "remove"; userId: string; name: string } | { op: "leave" };

export function GroupManagement({
  groupId,
  isAdmin,
  isOwner,
  currentUserId,
  ownerId,
  isArchived,
  members,
}: {
  groupId: string;
  isAdmin: boolean;
  isOwner: boolean;
  currentUserId: string;
  ownerId: string;
  isArchived: boolean;
  members: GroupMember[];
}) {
  const { isRefreshing, refresh } = useRefreshTransition();
  const [operationState, operate] = useFormState(groupOperationAction, initial);
  const [pending, setPending] = useState<PendingOperation | null>(null);

  useEffect(() => {
    if (operationState.ok) refresh();
  }, [operationState, refresh]);

  function confirmOperation() {
    if (!pending) return;
    const formData = new FormData();
    formData.set("group_id", groupId);
    formData.set("op", pending.op);
    if (pending.op === "remove") formData.set("user_id", pending.userId);
    operate(formData);
    setPending(null);
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader><CardTitle>Anggota grup</CardTitle></CardHeader>
        <CardContent>
          <ul className="flex flex-col divide-y divide-line">
            {members.map((member) => {
              const isActive = member.left_at === null;
              const memberName = member.profile?.full_name ?? "Anggota";
              return (
                <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium text-ink">{memberName}</p>
                    <p className="text-xs text-ink-soft">
                      {member.user_id === ownerId ? "Pemilik" : member.role === "admin" ? "Admin" : "Anggota"}
                      {" · "}{isActive ? "Aktif" : "Keluar"}
                    </p>
                    <p className="mt-1 text-xs text-ink-soft">Bergabung {formatDate(member.joined_at)}</p>
                  </div>
                  {isAdmin && !isArchived && isActive && member.user_id !== ownerId ? (
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <form action={operate} className="flex items-center gap-2">
                        <input type="hidden" name="group_id" value={groupId} />
                        <input type="hidden" name="op" value="role" />
                        <input type="hidden" name="user_id" value={member.user_id} />
                        <Select
                          name="role"
                          aria-label={`Peran ${memberName}`}
                          defaultValue={member.role}
                          className="h-9 w-32"
                        >
                          <option value="member">Anggota</option>
                          <option value="admin">Admin</option>
                        </Select>
                        <SubmitButton size="sm" loading={isRefreshing} loadingText="Memperbarui…">Simpan</SubmitButton>
                      </form>
                      {member.user_id !== currentUserId ? (
                        <RefreshButton
                          type="button"
                          variant="ghost"
                          size="sm"
                          isRefreshing={isRefreshing}
                          onClick={() => setPending({ op: "remove", userId: member.user_id, name: memberName })}
                        >
                          <UserRoundX /> Keluarkan
                        </RefreshButton>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {operationState.error ? <p className="mt-3 text-sm text-danger">{operationState.error}</p> : null}
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            {!isOwner ? (
              <RefreshButton type="button" variant="secondary" size="sm" isRefreshing={isRefreshing} onClick={() => setPending({ op: "leave" })}>
                <LogOut /> Keluar dari grup
              </RefreshButton>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={
          pending?.op === "remove" ? `Keluarkan ${pending.name} dari grup?` : "Keluar dari grup?"
        }
        description={
          pending?.op === "remove"
            ? "Keanggotaan plan yang sudah berjalan tidak berubah."
            : "Kamu tidak lagi dapat melihat grup ini. Keanggotaan plan yang sudah berjalan tidak berubah."
        }
        confirmLabel={pending?.op === "remove" ? "Keluarkan" : "Keluar"}
        onConfirm={confirmOperation}
      />
    </div>
  );
}
