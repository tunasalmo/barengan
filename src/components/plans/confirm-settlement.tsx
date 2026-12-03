"use client";

import { useEffect } from "react";
import { useFormState } from "react-dom";
import { Check, X } from "lucide-react";
import { confirmSettlementAction, type ActionState } from "@/app/actions/plans";
import { SubmitButton } from "@/components/auth/submit-button";
import { useRefreshTransition } from "@/components/refresh-feedback";
import { Input } from "@/components/ui/input";

const initial: ActionState = { error: null };

/** Konfirmasi/tolak pelunasan oleh penerima (bukan pembuat). */
export function ConfirmSettlementButtons({ settlementId }: { settlementId: string }) {
  const [state, action] = useFormState(confirmSettlementAction, initial);
  const { isRefreshing, refresh } = useRefreshTransition();
  useEffect(() => {
    if (state.ok) refresh();
  }, [state, refresh]);

  return (
    <div className="flex flex-col items-stretch gap-1 sm:items-end">
      <div className="flex flex-wrap items-center gap-1">
        <form action={action}>
          <input type="hidden" name="settlement_id" value={settlementId} />
          <input type="hidden" name="confirm" value="true" />
          <SubmitButton variant="soft" size="sm" className="w-auto" loading={isRefreshing} loadingText="Memperbarui…"><Check /> Konfirmasi</SubmitButton>
        </form>
        <form action={action} className="flex min-w-0 items-center gap-1">
          <input type="hidden" name="settlement_id" value={settlementId} />
          <input type="hidden" name="confirm" value="false" />
          <Input name="reason" placeholder="Alasan tolak" required className="h-8 min-w-0 w-32 text-xs" />
          <SubmitButton variant="ghost" size="sm" className="w-auto shrink-0 text-danger" loading={isRefreshing} loadingText="Memperbarui…"><X /> Tolak</SubmitButton>
        </form>
      </div>
      {state.error ? <p className="text-xs text-danger">{state.error}</p> : null}
    </div>
  );
}