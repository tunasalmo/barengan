"use client";

import { useRef, useState } from "react";
import { useEffect } from "react";
import { useFormState } from "react-dom";
import { LogOut } from "lucide-react";
import { memberOperationAction, type MemberState } from "@/app/actions/members";
import { RefreshButton, useRefreshTransition } from "@/components/refresh-feedback";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const initial: MemberState = { error: null };

export function LeavePlanButton({ planId }: { planId: string }) {
  const [state, action] = useFormState(memberOperationAction, initial);
  const { isRefreshing, refresh } = useRefreshTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (state.ok) refresh();
  }, [state, refresh]);

  function confirm() {
    formRef.current?.requestSubmit();
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <form ref={formRef} action={action} className="contents">
        <input type="hidden" name="op" value="leave" />
        <input type="hidden" name="plan_id" value={planId} />
      </form>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Keluar dari plan?"
        description="Kamu akan berhenti sebagai anggota dan kehilangan akses sisa keuangan plan ini."
        confirmLabel="Keluar"
        onConfirm={confirm}
      >
        <RefreshButton type="button" variant="secondary" size="sm" isRefreshing={isRefreshing}>
          <LogOut /> Keluar dari plan
        </RefreshButton>
      </ConfirmDialog>
      {state.error ? <p className="text-xs text-danger">{state.error}</p> : null}
    </div>
  );
}