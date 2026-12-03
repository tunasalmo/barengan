"use client";

import { useEffect, useState } from "react";
import { useFormState } from "react-dom";
import { MoreHorizontal } from "lucide-react";
import { memberOperationAction, type MemberState } from "@/app/actions/members";
import { RefreshButton, useRefreshTransition } from "@/components/refresh-feedback";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { PlanMember } from "@/lib/types";

const initial: MemberState = { error: null };

type DestructiveOp = "transfer" | "remove";

/** Menu kelola anggota (owner): peran, pemegang dana, transfer, keluarkan. */
export function MemberActions({
  planId,
  member,
  usesFund,
}: {
  planId: string;
  member: PlanMember;
  usesFund: boolean;
}) {
  const [state, action] = useFormState(memberOperationAction, initial);
  const { isRefreshing, refresh } = useRefreshTransition();
  const [pendingOp, setPendingOp] = useState<DestructiveOp | null>(null);

  useEffect(() => {
    if (state.ok) refresh();
  }, [state, refresh]);

  const hidden = (
    <>
      <input type="hidden" name="plan_id" value={planId} />
      <input type="hidden" name="user_id" value={member.user_id} />
    </>
  );

  function submit(op: DestructiveOp) {
    const fd = new FormData();
    fd.set("plan_id", planId);
    fd.set("user_id", member.user_id);
    fd.set("op", op);
    action(fd);
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <RefreshButton
            variant="ghost"
            size="icon"
            isRefreshing={isRefreshing}
            aria-label={isRefreshing ? "Memperbarui anggota" : "Kelola anggota"}
          >
            <MoreHorizontal />
          </RefreshButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <form action={action}>
            {hidden}
            <input type="hidden" name="op" value="role" />
            <input
              type="hidden"
              name="role"
              value={member.role === "treasurer" ? "member" : "treasurer"}
            />
            <DropdownMenuItem asChild>
              <button type="submit" className="w-full text-left">
                {member.role === "treasurer" ? "Jadikan anggota" : "Jadikan bendahara"}
              </button>
            </DropdownMenuItem>
          </form>

          {usesFund ? (
            <form action={action}>
              {hidden}
              <input type="hidden" name="op" value="fund_holder" />
              <DropdownMenuItem asChild>
                <button type="submit" className="w-full text-left">Tunjuk pemegang dana</button>
              </DropdownMenuItem>
            </form>
          ) : null}

          <DropdownMenuSeparator />

          <DropdownMenuItem asChild>
            <button
              type="button"
              onClick={() => setPendingOp("transfer")}
              className="w-full text-left"
            >
              Transfer kepemilikan
            </button>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <button
              type="button"
              onClick={() => setPendingOp("remove")}
              className="w-full text-left text-danger"
            >
              Keluarkan
            </button>
          </DropdownMenuItem>

          {state.error ? <div className="px-2 py-1.5 text-xs text-danger">{state.error}</div> : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={pendingOp !== null}
        onOpenChange={(v) => {
          if (!v) setPendingOp(null);
        }}
        title={pendingOp === "remove" ? "Keluarkan anggota ini?" : "Transfer kepemilikan plan?"}
        description={
          pendingOp === "remove"
            ? "Anggota akan kehilangan akses ke plan ini. Tindakan ini tidak bisa dibatalkan."
            : "Seluruh hak kepemilikan plan akan berpindah. Kamu akan tetap menjadi anggota."
        }
        confirmLabel={pendingOp === "remove" ? "Keluarkan" : "Transfer"}
        onConfirm={() => {
          if (pendingOp) submit(pendingOp);
        }}
      />
    </>
  );
}