"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useFormState } from "react-dom";
import { changePlanStatusAction, type ActionState } from "@/app/actions/plans";
import { SubmitButton } from "@/components/auth/submit-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input, Select } from "@/components/ui/input";
import { PLAN_STATUS_LABEL, type PlanStatus } from "@/lib/types";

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
  const formRef = useRef<HTMLFormElement>(null);
  const skipRef = useRef(false);
  const [toStatus, setToStatus] = useState<PlanStatus | null>(null);

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state.ok, router]);

  const options = NEXT[status];

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (skipRef.current) {
      skipRef.current = false;
      return;
    }
    e.preventDefault();
    const next = new FormData(e.currentTarget).get("status") as PlanStatus;
    if (next === "cancelled" || next === "completed") setToStatus(next);
    else formRef.current?.requestSubmit();
  }

  if (options.length === 0) return null;

  return (
    <div className="flex flex-col items-end gap-2">
      <form
        ref={formRef}
        action={action}
        onSubmit={handleSubmit}
        className="flex flex-wrap items-center gap-2"
      >
        <input type="hidden" name="plan_id" value={planId} />
        <Select name="status" defaultValue={options[0]} className="h-9 w-auto">
          {options.map((s) => <option key={s} value={s}>{PLAN_STATUS_LABEL[s]}</option>)}
        </Select>
        <Input name="reason" placeholder="Alasan (wajib jika batal)" className="h-9 w-56" />
        <SubmitButton size="sm" variant="secondary" className="w-auto">Ubah status</SubmitButton>
        {state.error ? <span className="text-xs text-danger">{state.error}</span> : null}
      </form>

      <ConfirmDialog
        open={toStatus !== null}
        onOpenChange={(v) => {
          if (!v) setToStatus(null);
        }}
        title={toStatus === "cancelled" ? "Batalkan plan?" : "Tandai plan selesai?"}
        description={
          toStatus === "cancelled"
            ? "Plan akan dibatalkan dan tidak bisa diubah lagi. Transaksi yang sudah terkonfirmasi tetap tercatat."
            : "Plan akan dikunci sebagai selesai. Tidak bisa diubah ke status lain setelah ini."
        }
        confirmLabel={toStatus === "cancelled" ? "Ya, batalkan" : "Ya, selesai"}
        danger={toStatus !== "completed"}
        onConfirm={() => {
          skipRef.current = true;
          formRef.current?.requestSubmit();
        }}
      />
    </div>
  );
}