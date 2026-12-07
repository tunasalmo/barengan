"use client";
import { Plus, Scale } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { recordExpenseAction } from "@/app/actions/plans";
import { useProofForm } from "@/components/plans/use-proof-form";
import { SubmitButton } from "@/components/auth/submit-button";
import { Amount } from "@/components/money";
import { Button } from "@/components/ui/button";
import { RefreshButton, useRefreshTransition } from "@/components/refresh-feedback";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseRupiah } from "@/lib/domain/money";
import { equalSplit } from "@/lib/domain/split";
import { newIdempotencyKey } from "@/lib/utils";
import type { PlanBudget, PlanMember } from "@/lib/types";
import type { PlanCategory } from "@/lib/data";

export function ExpenseDialog({
  planId,
  members,
  budgets,
  categories,
  usesFund,
  disabled = false,
}: {
  planId: string;
  members: PlanMember[];
  budgets: PlanBudget[];
  categories: PlanCategory[];
  usesFund: boolean;
  disabled?: boolean;
}) {
  const { isRefreshing, refresh } = useRefreshTransition();
  const [open, setOpen] = useState(false);
  const { state, handleSubmit, uploading, uploadError, pending } = useProofForm(recordExpenseAction, planId);
  const formRef = useRef<HTMLFormElement>(null);
  const [key, setKey] = useState(() => newIdempotencyKey());
  const [amount, setAmount] = useState("");
  const [payerType, setPayerType] = useState<"fund" | "member">(usesFund ? "fund" : "member");
  const [splits, setSplits] = useState<Record<string, string>>({});

  useEffect(() => {
    if (state.ok) {
      setOpen(false);
      setAmount("");
      setSplits({});
      setKey(newIdempotencyKey());
      formRef.current?.reset();
      refresh();
    }
  }, [state.ok, refresh]);

  const parsedAmount = parseRupiah(amount) ?? 0;
  const splitSum = useMemo(
    () => members.reduce((a, m) => a + (parseRupiah(splits[m.id] ?? "") ?? 0), 0),
    [members, splits],
  );

  function updateAmount(value: string) {
    setAmount(value);
    const parsed = parseRupiah(value);
    if (parsed === null || parsed <= 0 || members.length === 0) {
      setSplits({});
      return;
    }

    const parts = equalSplit(parsed, members.length);
    setSplits(Object.fromEntries(members.map((member, index) => [member.id, String(parts[index])])));
  }

  function divideEqually() {
    if (parsedAmount <= 0) return;
    const parts = equalSplit(parsedAmount, members.length);
    const next: Record<string, string> = {};
    members.forEach((m, i) => { next[m.id] = String(parts[i]); });
    setSplits(next);
  }

  const splitsJson = JSON.stringify(
    members.map((m) => ({ member_id: m.id, amount: parseRupiah(splits[m.id] ?? "") ?? 0 })),
  );
  const valid = parsedAmount > 0 && splitSum === parsedAmount;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <RefreshButton size="sm" disabled={disabled} isRefreshing={isRefreshing}><Plus /> Catat pengeluaran</RefreshButton>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader><DialogTitle>Catat pengeluaran</DialogTitle></DialogHeader>
        <form ref={formRef} onSubmit={handleSubmit} className="flex flex-col gap-4">
          <input type="hidden" name="plan_id" value={planId} />
          <input type="hidden" name="idempotency_key" value={key} />
          <input type="hidden" name="splits" value={splitsJson} />
          <input type="hidden" name="payer_type" value={payerType} />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="name">Nama pengeluaran</Label>
            <Input id="name" name="name" required placeholder="Sewa villa" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="note">Catatan (opsional)</Label>
            <Textarea
              id="note"
              name="note"
              maxLength={500}
              placeholder="Contoh: pembayaran uang muka untuk dua malam"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="expense-category">Kategori (opsional)</Label>
              <Select id="expense-category" name="category_id" defaultValue="">
                <option value="">Tanpa kategori</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="expense-budget-item">Item budget (opsional)</Label>
              <Select id="expense-budget-item" name="budget_item_id" defaultValue="">
                <option value="">Tidak dikaitkan</option>
                {budgets.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="amount">Nominal (Rp)</Label>
              <Input id="amount" name="amount" inputMode="numeric" required value={amount}
                onChange={(e) => updateAmount(e.target.value)} className="tabular-nums" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="spent_at">Tanggal</Label>
              <Input id="spent_at" name="spent_at" type="date" />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="payer">Sumber dana</Label>
            <Select id="payer" value={payerType} onChange={(e) => setPayerType(e.target.value as "fund" | "member")}>
              {usesFund ? <option value="fund">Kas bersama</option> : null}
              <option value="member">Dibayar anggota</option>
            </Select>
          </div>
          {payerType === "member" ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="payer_member_id">Yang membayar</Label>
              <Select id="payer_member_id" name="payer_member_id" required>
                {members.map((m) => <option key={m.id} value={m.id}>{m.profile?.full_name ?? "Anggota"}</option>)}
              </Select>
            </div>
          ) : null}

          <div className="rounded-lg border border-line p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-ink">Tanggungan per anggota</span>
              <Button type="button" variant="secondary" size="sm" onClick={divideEqually} disabled={parsedAmount <= 0}>
                <Scale /> Bagi rata
              </Button>
            </div>
            <p className="mb-2 text-xs text-ink-soft">Otomatis dibagi rata; kamu bisa mengubah nominal tiap anggota.</p>
            <div className="flex flex-col gap-2">
              {members.map((m) => (
                <div key={m.id} className="flex items-center gap-2">
                  <span className="flex-1 truncate text-sm text-ink">{m.profile?.full_name ?? "Anggota"}</span>
                  <Input
                    aria-label={`Tanggungan ${m.profile?.full_name ?? ""}`}
                    value={splits[m.id] ?? ""}
                    onChange={(e) => setSplits((s) => ({ ...s, [m.id]: e.target.value }))}
                    inputMode="numeric"
                    placeholder="0"
                    className="w-36 text-right tabular-nums"
                  />
                </div>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-sm">
              <span className="text-ink-soft">Total tanggungan</span>
              <span className={splitSum === parsedAmount && parsedAmount > 0 ? "font-semibold text-primary-dark" : "font-semibold text-danger"}>
                <Amount value={splitSum} /> / <Amount value={parsedAmount} />
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="proof">Bukti / struk (opsional)</Label>
            <Input id="proof" name="proof" type="file" accept="image/jpeg,image/png,application/pdf"
              className="h-auto py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary-soft file:px-3 file:py-1 file:text-sm file:font-medium file:text-primary-dark" />
            <p className="text-xs text-ink-soft">JPG, PNG, atau PDF, maksimal 5 MB.</p>
          </div>

          {uploadError ? <p className="text-sm text-danger">{uploadError}</p> : null}
          {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
          <SubmitButton
            disabled={!valid}
            loading={uploading || pending || isRefreshing}
            loadingText={uploading ? "Mengunggah…" : pending ? "Menyimpan…" : "Memperbarui…"}
          >
            Simpan pengeluaran
          </SubmitButton>
        </form>
      </DialogContent>
    </Dialog>
  );
}