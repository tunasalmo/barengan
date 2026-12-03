"use client";
import { ArrowRightLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { recordSettlementAction } from "@/app/actions/plans";
import { useProofForm } from "@/components/plans/use-proof-form";
import { SubmitButton } from "@/components/auth/submit-button";
import { RefreshButton, useRefreshTransition } from "@/components/refresh-feedback";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseRupiah } from "@/lib/domain/money";
import { newIdempotencyKey } from "@/lib/utils";
import type { PlanMember } from "@/lib/types";

export function SettlementDialog({
  planId,
  members,
  preset,
  canManage = false,
  memberId,
  triggerLabel = "Catat transfer",
}: {
  planId: string;
  members: PlanMember[];
  preset?: { from: string; to: string; amount: number };
  canManage?: boolean;
  memberId?: string;
  triggerLabel?: string;
}) {
  const { isRefreshing, refresh } = useRefreshTransition();
  const [open, setOpen] = useState(false);
  const { state, handleSubmit, uploading, uploadError, pending } = useProofForm(recordSettlementAction, planId);
  const [key, setKey] = useState(() => newIdempotencyKey());
  const [amount, setAmount] = useState(preset ? String(preset.amount) : "");

  useEffect(() => {
    if (state.ok) {
      setOpen(false);
      setKey(newIdempotencyKey());
      refresh();
    }
  }, [state.ok, refresh]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <RefreshButton size="sm" variant={preset ? "soft" : "secondary"} isRefreshing={isRefreshing}><ArrowRightLeft /> {triggerLabel}</RefreshButton>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Catat transfer pelunasan</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <input type="hidden" name="plan_id" value={planId} />
          <input type="hidden" name="idempotency_key" value={key} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="from_member_id">Dari</Label>
              {canManage ? (
                <Select id="from_member_id" name="from_member_id" defaultValue={preset?.from} required>
                  {members.map((m) => <option key={m.id} value={m.id}>{m.profile?.full_name ?? "Anggota"}</option>)}
                </Select>
              ) : (
                <>
                  <input type="hidden" name="from_member_id" value={memberId ?? ""} />
                  <Input value={members.find((m) => m.id === memberId)?.profile?.full_name ?? "Anggota"} readOnly />
                </>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="to_member_id">Ke</Label>
              {canManage ? (
                <Select id="to_member_id" name="to_member_id" defaultValue={preset?.to} required>
                  {members.map((m) => <option key={m.id} value={m.id}>{m.profile?.full_name ?? "Anggota"}</option>)}
                </Select>
              ) : (
                <>
                  <input type="hidden" name="to_member_id" value={preset?.to ?? ""} />
                  <Input value={members.find((m) => m.id === preset?.to)?.profile?.full_name ?? "Anggota"} readOnly />
                </>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="amount">Nominal (Rp)</Label>
              <Input id="amount" name="amount" inputMode="numeric" required value={amount}
                onChange={(e) => setAmount(e.target.value)} className="tabular-nums" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="type">Jenis</Label>
              <Select id="type" name="type" defaultValue="settlement">
                <option value="settlement">Pelunasan</option>
                <option value="refund">Refund sisa dana</option>
              </Select>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="proof">Bukti transfer (opsional)</Label>
            <Input id="proof" name="proof" type="file" accept="image/jpeg,image/png,application/pdf"
              className="h-auto py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary-soft file:px-3 file:py-1 file:text-sm file:font-medium file:text-primary-dark" />
            <p className="text-xs text-ink-soft">JPG, PNG, atau PDF, maksimal 5 MB.</p>
          </div>
          {uploadError ? <p className="text-sm text-danger">{uploadError}</p> : null}
          {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
          <SubmitButton
            disabled={parseRupiah(amount) === null}
            loading={uploading || pending || isRefreshing}
            loadingText={uploading ? "Mengunggah…" : pending ? "Menyimpan…" : "Memperbarui…"}
          >
            Simpan transfer
          </SubmitButton>
          <p className="text-xs text-ink-soft">
            Penerima atau owner/bendahara perlu mengonfirmasi sebelum transfer dihitung ke saldo. Pencatat tidak dapat mengonfirmasi transfernya sendiri.
          </p>
        </form>
      </DialogContent>
    </Dialog>
  );
}