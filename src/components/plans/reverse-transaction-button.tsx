"use client";

import { useEffect, useState } from "react";
import { useFormState } from "react-dom";
import { RotateCcw } from "lucide-react";
import { reverseTransactionAction, type ActionState } from "@/app/actions/plans";
import { SubmitButton } from "@/components/auth/submit-button";
import { Button } from "@/components/ui/button";
import { RefreshButton, useRefreshTransition } from "@/components/refresh-feedback";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: ActionState = { error: null };

export function ReverseTransactionButton({
  planId,
  kind,
  transactionId,
}: {
  planId: string;
  kind: "contribution" | "expense" | "settlement";
  transactionId: string;
}) {
  const { isRefreshing, refresh } = useRefreshTransition();
  const [open, setOpen] = useState(false);
  const [state, action] = useFormState(reverseTransactionAction, initial);

  useEffect(() => {
    if (state.ok) {
      setOpen(false);
      refresh();
    }
  }, [state.ok, refresh]);

  return (
    <>
      <RefreshButton variant="ghost" size="sm" isRefreshing={isRefreshing} onClick={() => setOpen(true)}>
        <RotateCcw /> Koreksi
      </RefreshButton>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Koreksi transaksi?</DialogTitle>
            <DialogDescription>
              Transaksi asli tetap tersimpan. Baris pembalik akan ditambahkan dan saldo dihitung ulang.
              Tindakan ini tidak dapat dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <form action={action} className="flex flex-col gap-4">
            <input type="hidden" name="plan_id" value={planId} />
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="transaction_id" value={transactionId} />
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`reverse-reason-${transactionId}`}>Alasan koreksi</Label>
              <Textarea
                id={`reverse-reason-${transactionId}`}
                name="reason"
                required
                maxLength={500}
                placeholder="Jelaskan alasan pembatalan/koreksi"
              />
            </div>
            {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Batal</Button>
              <SubmitButton variant="danger" className="w-auto" loading={isRefreshing} loadingText="Memperbarui…">Koreksi transaksi</SubmitButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
