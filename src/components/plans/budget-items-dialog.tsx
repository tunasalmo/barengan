"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useFormState } from "react-dom";
import { replaceBudgetItemsAction, type PlanEditState } from "@/app/actions/plans";
import { SubmitButton } from "@/components/auth/submit-button";
import { RefreshButton, useRefreshTransition } from "@/components/refresh-feedback";
import { Amount } from "@/components/money";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseRupiah } from "@/lib/domain/money";
import type { PlanBudget } from "@/lib/types";

const initialState: PlanEditState = { error: null };
type BudgetRow = { name: string; amount: string; category_id: string | null };

export function BudgetItemsDialog({
  planId,
  items,
  canEdit,
  requiresReason,
}: {
  planId: string;
  items: PlanBudget[];
  canEdit: boolean;
  requiresReason: boolean;
}) {
  const { isRefreshing, refresh } = useRefreshTransition();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<BudgetRow[]>(() =>
    items.length
      ? items.map((item) => ({
          name: item.name,
          amount: String(item.est_amount),
          category_id: item.category_id,
        }))
      : [{ name: "", amount: "", category_id: null }],
  );
  const [state, action] = useFormState(replaceBudgetItemsAction, initialState);

  useEffect(() => {
    if (state.ok) {
      setOpen(false);
      refresh();
    }
  }, [state.ok, refresh]);

  const total = rows.reduce((sum, row) => sum + (parseRupiah(row.amount) ?? 0), 0);
  const payload = useMemo(
    () => JSON.stringify(rows.map((row) => ({
      name: row.name,
      est_amount: parseRupiah(row.amount) ?? 0,
      category_id: row.category_id,
    }))),
    [rows],
  );
  const valid = rows.length > 0
    && rows.every((row) => row.name.trim().length > 0 && (parseRupiah(row.amount) ?? 0) > 0)
    && Number.isSafeInteger(total);
  const hasChanges = rows.length !== items.length || rows.some((row, index) => {
    const savedItem = items[index];
    return !savedItem
      || row.name.trim() !== savedItem.name
      || parseRupiah(row.amount) !== savedItem.est_amount
      || row.category_id !== savedItem.category_id;
  });

  if (!canEdit) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <RefreshButton size="sm" variant="secondary" isRefreshing={isRefreshing}>
          {items.length > 0 ? <Pencil /> : <Plus />}
          {items.length > 0 ? "Ubah rincian" : "Tambah rincian"}
        </RefreshButton>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Rincian budget</DialogTitle>
          <DialogDescription>
            Total estimasi menjadi target patungan baru. Target anggota akan disesuaikan otomatis; pembagian custom mempertahankan proporsi sebelumnya.
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          <input type="hidden" name="plan_id" value={planId} />
          <input type="hidden" name="items" value={payload} />
          <div className="flex flex-col gap-3">
            {rows.map((row, index) => (
              <div key={index} className="flex flex-col gap-2 rounded-lg border border-line p-3 sm:flex-row sm:items-end">
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Label htmlFor={`budget-item-name-${planId}-${index}`}>Nama item</Label>
                  <Input
                    id={`budget-item-name-${planId}-${index}`}
                    value={row.name}
                    maxLength={120}
                    onChange={(event) => setRows((current) => current.map((item, rowIndex) =>
                      rowIndex === index ? { ...item, name: event.target.value } : item))}
                    placeholder="Contoh: Transportasi"
                    required
                  />
                </div>
                <div className="flex flex-1 flex-col gap-1.5 sm:max-w-44">
                  <Label htmlFor={`budget-item-amount-${planId}-${index}`}>Estimasi (Rp)</Label>
                  <Input
                    id={`budget-item-amount-${planId}-${index}`}
                    value={row.amount}
                    inputMode="numeric"
                    onChange={(event) => setRows((current) => current.map((item, rowIndex) =>
                      rowIndex === index ? { ...item, amount: event.target.value } : item))}
                    placeholder="0"
                    required
                  />
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => setRows((current) => current.filter((_, rowIndex) => rowIndex !== index))}
                  aria-label={`Hapus item budget ${row.name || index + 1}`}
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="self-start"
            onClick={() => setRows((current) => [...current, { name: "", amount: "", category_id: null }])}
          >
            <Plus /> Tambah item
          </Button>
          <div className="flex items-center justify-between border-t border-line pt-3">
            <span className="text-sm font-medium text-ink-soft">Total target baru</span>
            <Amount value={total} className="text-lg font-bold text-ink" />
          </div>
          {requiresReason ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`budget-change-reason-${planId}`}>Alasan perubahan (wajib)</Label>
              <Input
                id={`budget-change-reason-${planId}`}
                name="reason"
                maxLength={500}
                placeholder="Contoh: estimasi transportasi naik"
                required
              />
            </div>
          ) : null}
          {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
          <div className="flex justify-end">
            <SubmitButton disabled={!valid || !hasChanges} loading={isRefreshing} loadingText="Memperbarui…">Simpan rincian</SubmitButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
