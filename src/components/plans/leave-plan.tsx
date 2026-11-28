"use client";

import { useRef, useState } from "react";
import { useEffect } from "react";
import { useFormState } from "react-dom";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { memberOperationAction, type MemberState } from "@/app/actions/members";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const initial: MemberState = { error: null };

export function LeavePlanButton({ planId }: { planId: string }) {
  const [state, action] = useFormState(memberOperationAction, initial);
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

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
        <Button type="button" variant="secondary" size="sm">
          <LogOut /> Keluar dari plan
        </Button>
      </ConfirmDialog>
      {state.error ? <p className="text-xs text-danger">{state.error}</p> : null}
    </div>
  );
}