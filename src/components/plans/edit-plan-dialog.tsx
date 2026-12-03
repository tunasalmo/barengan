"use client";

import { Pencil } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useFormState } from "react-dom";
import { setContributionTargetsAction, updatePlanAction, type PlanEditState } from "@/app/actions/plans";
import { SubmitButton } from "@/components/auth/submit-button";
import { RefreshButton, useRefreshTransition } from "@/components/refresh-feedback";
import { Amount } from "@/components/money";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseRupiah } from "@/lib/domain/money";
import type { Plan, PlanMember } from "@/lib/types";
import type { PlanCategory } from "@/lib/data";

const initial: PlanEditState = { error: null };
type SplitMethod = "equal" | "custom" | "percentage";

export function EditPlanDialog({
  plan,
  members,
  categories,
}: {
  plan: Plan;
  members: PlanMember[];
  categories: PlanCategory[];
}) {
  const { isRefreshing, refresh } = useRefreshTransition();
  const [open, setOpen] = useState(false);
  const [infoState, updateInfo] = useFormState(updatePlanAction, initial);
  const [targetState, updateTargets] = useFormState(setContributionTargetsAction, initial);
  const [method, setMethod] = useState<SplitMethod>(
    plan.split_method === "custom" || plan.split_method === "percentage" ? plan.split_method : "equal",
  );
  const [amounts, setAmounts] = useState<Record<string, string>>(
    Object.fromEntries(members.map((member) => [member.user_id, String(member.target_amount)])),
  );
  const [percentages, setPercentages] = useState<Record<string, string>>(
    Object.fromEntries(members.map((member) => [member.user_id, String(member.percentage ?? 0)])),
  );

  useEffect(() => {
    if (infoState.ok || targetState.ok) refresh();
  }, [infoState, targetState, refresh]);

  const targetPayload = useMemo(() => {
    if (method === "equal") return "{}";
    const values = Object.fromEntries(members.map((member) => {
      if (method === "percentage") {
        const parsed = Number(percentages[member.user_id]);
        return [member.user_id, Number.isFinite(parsed) ? parsed : null];
      }
      return [member.user_id, parseRupiah(amounts[member.user_id])];
    }));
    return JSON.stringify(values);
  }, [amounts, members, method, percentages]);

  const amountTotal = members.reduce((sum, member) => sum + (parseRupiah(amounts[member.user_id]) ?? 0), 0);
  const percentageTotal = members.reduce((sum, member) => {
    const value = Number(percentages[member.user_id]);
    return sum + (Number.isFinite(value) ? value : 0);
  }, 0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <RefreshButton variant="secondary" isRefreshing={isRefreshing}><Pencil /> Edit plan</RefreshButton>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit plan</DialogTitle>
          <DialogDescription>Perubahan metadata dan pembagian target disimpan secara terpisah.</DialogDescription>
        </DialogHeader>

        <form action={updateInfo} className="flex flex-col gap-3 rounded-lg border border-line p-4">
          <h3 className="text-sm font-semibold text-ink">Informasi plan</h3>
          <input type="hidden" name="plan_id" value={plan.id} />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`edit-name-${plan.id}`}>Nama plan</Label>
            <Input id={`edit-name-${plan.id}`} name="name" required maxLength={120} defaultValue={plan.name} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`edit-description-${plan.id}`}>Deskripsi</Label>
            <Textarea id={`edit-description-${plan.id}`} name="description" maxLength={2000} defaultValue={plan.description ?? ""} />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`edit-category-${plan.id}`}>Kategori</Label>
              <Select id={`edit-category-${plan.id}`} name="category_id" defaultValue={plan.category_id ?? ""}>
                <option value="">Tanpa kategori</option>
                {categories.map((category) => (
                  <option
                    key={category.id}
                    value={category.id}
                    disabled={!category.is_active && category.id !== plan.category_id}
                  >
                    {category.name}{category.is_active ? "" : " (nonaktif)"}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`edit-start-${plan.id}`}>Tanggal mulai</Label>
              <Input id={`edit-start-${plan.id}`} name="start_date" type="date" defaultValue={plan.start_date ?? ""} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`edit-target-${plan.id}`}>Tanggal selesai</Label>
              <Input id={`edit-target-${plan.id}`} name="target_date" type="date" defaultValue={plan.target_date ?? ""} />
            </div>
          </div>
          {infoState.error ? <p className="text-sm text-danger">{infoState.error}</p> : null}
          {infoState.ok ? <p className="text-sm text-primary-dark">Informasi plan tersimpan.</p> : null}
          <div className="flex justify-end"><SubmitButton size="sm" loading={isRefreshing} loadingText="Memperbarui…">Simpan informasi</SubmitButton></div>
        </form>

        <form action={updateTargets} className="flex flex-col gap-3 rounded-lg border border-line p-4">
          <h3 className="text-sm font-semibold text-ink">Target kontribusi</h3>
          <input type="hidden" name="plan_id" value={plan.id} />
          <input type="hidden" name="method" value={method} />
          <input type="hidden" name="targets" value={targetPayload} />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`edit-split-${plan.id}`}>Metode pembagian</Label>
            <Select id={`edit-split-${plan.id}`} value={method} onChange={(event) => setMethod(event.target.value as SplitMethod)}>
              <option value="equal">Bagi rata</option>
              <option value="custom">Nominal custom</option>
              <option value="percentage">Persentase</option>
            </Select>
          </div>
          {method !== "equal" ? (
            <div className="flex flex-col divide-y divide-line">
              {members.map((member) => (
                <div key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                  <span className="min-w-0 flex-1 text-sm font-medium text-ink">{member.profile?.full_name ?? "Anggota"}</span>
                  {method === "custom" ? (
                    <Input
                      aria-label={`Target ${member.profile?.full_name ?? "anggota"}`}
                      inputMode="numeric"
                      value={amounts[member.user_id] ?? ""}
                      onChange={(event) => setAmounts((current) => ({ ...current, [member.user_id]: event.target.value }))}
                      className="w-40 text-right tabular-nums"
                    />
                  ) : (
                    <div className="flex items-center gap-2">
                      <Input
                        aria-label={`Persentase ${member.profile?.full_name ?? "anggota"}`}
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        value={percentages[member.user_id] ?? ""}
                        onChange={(event) => setPercentages((current) => ({ ...current, [member.user_id]: event.target.value }))}
                        className="w-28 text-right tabular-nums"
                      />
                      <span className="text-sm text-ink-soft">%</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : null}
          {method === "custom" ? (
            <p className={`text-xs ${amountTotal === plan.target_budget ? "text-primary-dark" : "text-danger"}`}>
              Total target: <Amount value={amountTotal} /> dari <Amount value={plan.target_budget} />
            </p>
          ) : null}
          {method === "percentage" ? (
            <p className={`text-xs ${Math.round(percentageTotal * 100) === 10000 ? "text-primary-dark" : "text-danger"}`}>
              Total persentase: {percentageTotal.toFixed(2)}% (harus 100%).
            </p>
          ) : null}
          {targetState.error ? <p className="text-sm text-danger">{targetState.error}</p> : null}
          {targetState.ok ? <p className="text-sm text-primary-dark">Target anggota tersimpan.</p> : null}
          <div className="flex justify-end"><SubmitButton size="sm" loading={isRefreshing} loadingText="Memperbarui…">Simpan pembagian</SubmitButton></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
