"use client";

import { useEffect } from "react";
import { useFormState } from "react-dom";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { memberOperationAction, type MemberState } from "@/app/actions/members";
import { Button } from "@/components/ui/button";

const initial: MemberState = { error: null };

export function LeavePlanButton({ planId }: { planId: string }) {
  const [state, action] = useFormState(memberOperationAction, initial);
  const router = useRouter();
  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm("Keluar dari plan ini?")) e.preventDefault();
      }}
      className="flex flex-col items-end gap-1"
    >
      <input type="hidden" name="op" value="leave" />
      <input type="hidden" name="plan_id" value={planId} />
      <Button type="submit" variant="secondary" size="sm"><LogOut /> Keluar dari plan</Button>
      {state.error ? <p className="text-xs text-danger">{state.error}</p> : null}
    </form>
  );
}