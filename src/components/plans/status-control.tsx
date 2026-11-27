"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useFormState } from "react-dom";
import { changePlanStatusAction, type ActionState } from "@/app/actions/plans";
import { SubmitButton } from "@/components/auth/submit-button";
import { Input, Select } from "@/components/ui/input";
import type { PlanStatus } from "@/lib/types";
import { PLAN_STATUS_LABEL } from "@/lib/types";

const initial: ActionState = { error: null };

const NEXT: Record<PlanStatus, PlanStatus[]> = {
  planning: ["collecting", "cancelled"],
  collecting: ["planning", "in_progress", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

export function StatusControl({ planId, status }: { planId: string; status: PlanStatus }) {
  const router = useRouter();
  const [state, action] = useFormState(changePlanStatusAction, initial);
  const options = NEXT[status];

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state.ok, router]);

  if (options.length === 0) return null;

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="plan_id" value={planId} />
      <Select name="status" defaultValue={options[0]} className="h-9 w-auto">
        {options.map((s) => <option key={s} value={s}>{PLAN_STATUS_LABEL[s]}</option>)}
      </Select>
      <Input name="reason" placeholder="Alasan (wajib jika batal)" className="h-9 w-56" />
      <SubmitButton size="sm" variant="secondary" className="w-auto">Ubah status</SubmitButton>
      {state.error ? <span className="text-xs text-danger">{state.error}</span> : null}
    </form>
  );
}