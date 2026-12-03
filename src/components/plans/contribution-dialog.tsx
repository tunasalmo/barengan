"use client";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { recordContributionAction } from "@/app/actions/plans";
import { useProofForm } from "@/components/plans/use-proof-form";
import { SubmitButton } from "@/components/auth/submit-button";
import { RefreshButton, useRefreshTransition } from "@/components/refresh-feedback";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseRupiah } from "@/lib/domain/money";
import { newIdempotencyKey } from "@/lib/utils";
import type { PlanMember } from "@/lib/types";

export function ContributionDialog({
  planId,
  members,
  canManage,
  memberId,
}: {
  planId: string;
  members: PlanMember[];
  canManage: boolean;
  memberId: string;
}) {
  const { isRefreshing, refresh } = useRefreshTransition();
  const [open, setOpen] = useState(false);
  const { state, handleSubmit, uploading, uploadError, pending } = useProofForm(recordContributionAction, planId);
  const [key, setKey] = useState(() => newIdempotencyKey());
  const [amount, setAmount] = useState("");

  useEffect(() => {
    if (state.ok) {
      setOpen(false);
      setAmount("");
      setKey(newIdempotencyKey());
      refresh();
    }
  }, [state.ok, refresh]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><RefreshButton size="sm" isRefreshing={isRefreshing}><Plus /> Catat setoran</RefreshButton></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Catat setoran kontribusi</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <input type="hidden" name="plan_id" value={planId} />
          <input type="hidden" name="idempotency_key" value={key} />
          {!canManage ? <input type="hidden" name="member_id" value={memberId} /> : null}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="member_id">Anggota</Label>
            {canManage ? (
              <Select id="member_id" name="member_id" required>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>{m.profile?.full_name ?? "Anggota"}</option>
                ))}
              </Select>
            ) : (
              <Input value={members.find((m) => m.id === memberId)?.profile?.full_name ?? "Anggota"} readOnly />
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="amount">Nominal (Rp)</Label>
            <Input id="amount" name="amount" inputMode="numeric" required value={amount}
              onChange={(e) => setAmount(e.target.value)} placeholder="1.500.000" className="tabular-nums" />
            {amount && parseRupiah(amount) === null ? <p className="text-xs text-danger">Gunakan angka bulat.</p> : null}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="paid_at">Tanggal bayar</Label>
              <Input id="paid_at" name="paid_at" type="date" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="method">Metode</Label>
              <Select id="method" name="method" defaultValue="transfer">
                <option value="transfer">Transfer</option>
                <option value="cash">Tunai</option>
                <option value="ewallet">E-wallet</option>
                <option value="qris">QRIS</option>
                <option value="other">Lainnya</option>
              </Select>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="proof">Bukti bayar (opsional)</Label>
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
            Simpan setoran
          </SubmitButton>
          <p className="text-xs text-ink-soft">
            Satu orang lain perlu memverifikasi setoran. Jika dicatat anggota, owner/bendahara yang memverifikasi; jika dicatat owner, anggota aktif lain boleh memverifikasi.
          </p>
        </form>
      </DialogContent>
    </Dialog>
  );
}