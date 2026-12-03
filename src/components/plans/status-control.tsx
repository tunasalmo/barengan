"use client";
import { ArrowRightLeft, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { useFormState } from "react-dom";
import { changePlanStatusAction, type ActionState } from "@/app/actions/plans";
import { SubmitButton } from "@/components/auth/submit-button";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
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
  const [open, setOpen] = useState(false);
  const [isRefreshing, startTransition] = useTransition();

  useEffect(() => {
    if (state.ok) {
      setOpen(false);
      startTransition(() => router.refresh());
    }
  }, [state, router, startTransition]);

  const options = NEXT[status];

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (skipRef.current) {
      skipRef.current = false;
      return;
    }
    const next = new FormData(e.currentTarget).get("status") as PlanStatus;
    if (next === "cancelled" || next === "completed") {
      e.preventDefault();
      setToStatus(next);
    }
  }

  if (options.length === 0) return null;

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={isRefreshing}
            aria-busy={isRefreshing}
          >
            {isRefreshing ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowRightLeft />}
            {isRefreshing ? "Memperbarui…" : "Ubah status"}
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ubah status plan</DialogTitle>
            <DialogDescription>
              {status === "planning"
                ? "Pindahkan plan ke Pengumpulan Dana terlebih dahulu. Dari tahap itu, Anda bisa mengubahnya ke Berjalan. Pengeluaran dapat dicatat mulai tahap Pengumpulan Dana."
                : status === "collecting"
                  ? "Pengeluaran dapat dicatat pada tahap ini. Ubah ke Berjalan saat plan siap dijalankan."
                  : "Pilih tahap plan berikutnya. Pembatalan memerlukan alasan."}
            </DialogDescription>
          </DialogHeader>
          <form
            ref={formRef}
            action={action}
            onSubmit={handleSubmit}
            className="flex flex-col gap-4"
          >
            <input type="hidden" name="plan_id" value={planId} />
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`plan-status-${planId}`} className="text-sm font-medium text-ink">Status</label>
              <Select id={`plan-status-${planId}`} name="status" defaultValue={options[0]}>
                {options.map((s) => <option key={s} value={s}>{PLAN_STATUS_LABEL[s]}</option>)}
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`plan-status-reason-${planId}`} className="text-sm font-medium text-ink">Alasan pembatalan (jika membatalkan)</label>
              <Input id={`plan-status-reason-${planId}`} name="reason" placeholder="Tulis alasan jika plan dibatalkan" />
            </div>
            {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
            <div className="flex justify-end">
              <SubmitButton size="sm" loadingText="Menyimpan status…">Simpan status</SubmitButton>
            </div>
          </form>
        </DialogContent>
      </Dialog>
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
    </>
  );
}