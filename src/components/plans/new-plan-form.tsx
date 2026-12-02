"use client";
import { Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useFormState } from "react-dom";
import { createCustomPlanAction, type ActionState } from "@/app/actions/plans";
import { SubmitButton } from "@/components/auth/submit-button";
import { Amount } from "@/components/money";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseRupiah } from "@/lib/domain/money";
import { newIdempotencyKey } from "@/lib/utils";

const initial: ActionState = { error: null };
interface Row { name: string; amount: string }

export function NewPlanForm({ groupId, groupName }: { groupId?: string; groupName?: string }) {
  const [state, action] = useFormState(createCustomPlanAction, initial);
  const [idempotencyKey] = useState(() => newIdempotencyKey());
  const [rows, setRows] = useState<Row[]>([
    { name: "Transportasi", amount: "" },
    { name: "Akomodasi", amount: "" },
    { name: "Konsumsi", amount: "" },
  ]);

  const total = useMemo(
    () => rows.reduce((a, r) => a + (parseRupiah(r.amount) ?? 0), 0),
    [rows],
  );

  function update(i: number, patch: Partial<Row>) {
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }

  const itemsJson = JSON.stringify(
    rows
      .filter((r) => r.name.trim() && parseRupiah(r.amount) !== null)
      .map((r) => ({ name: r.name.trim(), est_amount: parseRupiah(r.amount)! })),
  );

  return (
    <form action={action} className="flex flex-col gap-6">
      <input type="hidden" name="idempotency_key" value={idempotencyKey} />
      <input type="hidden" name="items" value={itemsJson} />
      {groupId ? <input type="hidden" name="group_id" value={groupId} /> : null}

      <Card>
        <CardHeader>
          <CardTitle>Informasi plan</CardTitle>
          {groupName ? (
            <p className="text-sm text-ink-soft">
              Plan ini terhubung ke grup <span className="font-medium text-ink">{groupName}</span>.
              Anggota grup tidak otomatis menjadi anggota plan.
            </p>
          ) : null}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="name">Nama plan</Label>
            <Input id="name" name="name" required maxLength={120} placeholder="Liburan ke Yogyakarta" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="description">Deskripsi (opsional)</Label>
            <Textarea id="description" name="description" maxLength={2000} placeholder="Rencana singkat kegiatan" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="start_date">Mulai</Label>
              <Input id="start_date" name="start_date" type="date" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="end_date">Selesai</Label>
              <Input id="end_date" name="end_date" type="date" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="visibility">Visibilitas</Label>
              <Select id="visibility" name="visibility" defaultValue="private">
                <option value="private">Privat</option>
                <option value="public">Publik</option>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Rincian budget</CardTitle>
          <Button type="button" variant="secondary" size="sm" onClick={() => setRows((rs) => [...rs, { name: "", amount: "" }])}>
            <Plus /> Tambah item
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {rows.map((r, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input
                aria-label={`Nama item ${i + 1}`}
                value={r.name}
                onChange={(e) => update(i, { name: e.target.value })}
                placeholder="Nama item"
                className="flex-1"
              />
              <Input
                aria-label={`Nominal item ${i + 1}`}
                value={r.amount}
                onChange={(e) => update(i, { amount: e.target.value })}
                placeholder="0"
                inputMode="numeric"
                className="w-40 text-right tabular-nums"
              />
              <Button type="button" variant="ghost" size="icon" onClick={() => setRows((rs) => rs.filter((_, idx) => idx !== i))} aria-label="Hapus item">
                <Trash2 />
              </Button>
            </div>
          ))}
          <div className="flex items-center justify-between border-t border-line pt-3">
            <span className="text-sm font-medium text-ink-soft">Total budget</span>
            <Amount value={total} className="text-lg font-bold text-ink" />
          </div>
        </CardContent>
      </Card>

      {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
      <SubmitButton size="lg" disabled={total <= 0 || rows.every((r) => !r.name.trim())}>Buat Plan</SubmitButton>
    </form>
  );
}