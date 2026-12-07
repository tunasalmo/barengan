"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { newIdempotencyKey } from "@/lib/utils";
import { parseRupiah } from "@/lib/domain/money";
import { redistributeContributionTargets } from "@/lib/domain/budget";
import type { BudgetItemInput } from "@/lib/types";

export interface ActionState {
  error: string | null;
  ok?: boolean;
}

export interface PlanEditState {
  error: string | null;
  ok?: boolean;
}

const budgetItem = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1).max(120),
  est_amount: z.number().int().positive(),
});

function mapRpcError(message: string): string {
  const m = message.toUpperCase();
  if (m.includes("FORBIDDEN") || m.includes("INSUFFICIENT_ROLE")) return "Kamu tidak punya izin untuk aksi ini.";
  if (m.includes("EMAIL_NOT_VERIFIED")) return "Verifikasi email kamu terlebih dahulu.";
  if (m.includes("SPLIT_SUM_MISMATCH")) return "Total pembagian harus sama dengan nominal pengeluaran.";
  if (m.includes("CUSTOM_SUM_MISMATCH")) return "Total target custom harus sama dengan budget plan.";
  if (m.includes("INVALID_TARGET")) return "Target nominal harus Rupiah bulat dan tidak boleh negatif.";
  if (m.includes("PERCENTAGE_SUM_MISMATCH")) return "Total persentase harus tepat 100%.";
  if (m.includes("INVALID_PERCENTAGE")) return "Persentase harus antara 0–100 dengan maksimal 2 angka desimal.";
  if (m.includes("CUSTOM_TARGETS_INCOMPLETE")) return "Target harus diisi untuk semua anggota aktif.";
  if (m.includes("INVALID_CATEGORY")) return "Kategori tidak valid.";
  if (m.includes("INVALID_BUDGET_ITEM")) return "Item budget tidak termasuk dalam plan ini.";
  if (m.includes("NOTE_TOO_LONG")) return "Catatan maksimal 500 karakter.";
  if (m.includes("INVALID_BUDGET_ITEMS")) return "Periksa nama dan nominal setiap rincian budget.";
  if (m.includes("INVALID_DATES")) return "Tanggal selesai tidak boleh sebelum tanggal mulai.";
  if (m.includes("INVALID_MAX_MEMBERS")) return "Batas anggota harus lebih dari nol.";
  if (m.includes("GROUP_ARCHIVED")) return "Grup sudah diarsipkan.";
  if (m.includes("SELF_VERIFY") || m.includes("SELF_VERIFICATION") || m.includes("SELF_CONFIRM"))
    return "Tidak bisa memverifikasi transaksi kamu sendiri.";
  if (m.includes("NOT_PENDING") || m.includes("ALREADY_PROCESSED")) return "Transaksi ini sudah diproses.";
  if (m.includes("REASON_REQUIRED")) return "Alasan wajib diisi.";
  if (m.includes("ALREADY_REVERSED")) return "Transaksi ini sudah pernah dikoreksi.";
  if (m.includes("ALREADY_REVERSAL")) return "Baris koreksi tidak dapat dikoreksi lagi.";
  if (m.includes("NOT_CONFIRMED")) return "Hanya transaksi terkonfirmasi yang dapat dikoreksi.";
  if (m.includes("TRANSACTION_NOT_FOUND")) return "Transaksi tidak ditemukan di plan ini.";
  if (m.includes("PLAN_READ_ONLY")) return "Plan sudah selesai/dibatalkan; transaksi tidak dapat dikoreksi.";
  if (m.includes("JOIN_CODE_INVALID")) return "Kode gabung salah atau kedaluwarsa.";
  if (m.includes("PLAN_CLOSED")) return "Plan sudah selesai atau dibatalkan.";
  if (m.includes("PLAN_FULL")) return "Plan sudah mencapai batas anggota.";
  if (m.includes("FUND_DISPOSITION_REQUIRED")) return "Tetapkan penyelesaian sisa dana kas sebelum menyelesaikan plan.";
  if (m.includes("PLAN_NOT_ACTIVE"))
    return "Pengeluaran hanya bisa dicatat saat status Pengumpulan Dana atau Berjalan.";
  if (m.includes("NO_CASH_FUND")) return "Plan ini tidak memakai kas bersama.";
  if (m.includes("INVALID_METHOD")) return "Metode pembayaran tidak valid.";
  if (m.includes("INVALID_TRANSITION")) return "Perubahan status tidak diizinkan.";
  if (m.includes("OWNER_MUST_TRANSFER")) return "Transfer kepemilikan dulu sebelum keluar.";
  if (m.includes("MEMBER_HAS_BALANCE")) return "Masih ada saldo unsettled; selesaikan dulu.";
  if (m.includes("INSUFFICIENT_FUND")) return "Dana kas tidak mencukupi.";
  if (m.includes("INVALID_AMOUNT") || m.includes("INVALID_TOTAL")) return "Nominal tidak valid.";
  if (m.includes("PLAN_LOCKED")) return "Plan sudah selesai/dibatalkan; tidak bisa diubah.";
  return "Terjadi kesalahan. Coba lagi.";
}

export async function updatePlanAction(_prev: PlanEditState, fd: FormData): Promise<PlanEditState> {
  const parsed = z.object({
    plan_id: z.string().uuid(),
    name: z.string().trim().min(1).max(120),
    description: z.string().max(2000),
    category_id: z.union([z.literal(""), z.string().uuid()]),
    start_date: z.union([z.literal(""), z.string().date()]),
    target_date: z.union([z.literal(""), z.string().date()]),
  }).safeParse({
    plan_id: String(fd.get("plan_id") ?? ""),
    name: String(fd.get("name") ?? "").trim(),
    description: String(fd.get("description") ?? ""),
    category_id: String(fd.get("category_id") ?? ""),
    start_date: String(fd.get("start_date") ?? ""),
    target_date: String(fd.get("target_date") ?? ""),
  });
  if (!parsed.success) return { error: "Periksa kembali nama, kategori, dan tanggal plan." };
  const value = parsed.data;
  if (value.start_date && value.target_date && value.target_date < value.start_date) {
    return { error: "Tanggal selesai tidak boleh sebelum tanggal mulai." };
  }

  const supabase = createClient();
  const { error } = await supabase.rpc("update_plan", {
    p_plan_id: value.plan_id,
    p_name: value.name,
    p_description: value.description,
    p_category_id: value.category_id || null,
    p_clear_category: !value.category_id,
    p_start_date: value.start_date || null,
    p_target_date: value.target_date || null,
    p_clear_start_date: !value.start_date,
    p_clear_target_date: !value.target_date,
  });
  if (error) return { error: mapRpcError(error.message) };
  return { ok: true, error: null };
}

export async function setContributionTargetsAction(_prev: PlanEditState, fd: FormData): Promise<PlanEditState> {
  const planId = String(fd.get("plan_id") ?? "");
  const method = String(fd.get("method") ?? "");
  if (!z.string().uuid().safeParse(planId).success) return { error: "Plan tidak valid." };
  if (!z.enum(["equal", "custom", "percentage"]).safeParse(method).success) {
    return { error: "Metode pembagian tidak valid." };
  }

  let custom: Record<string, number> | null = null;
  if (method !== "equal") {
    let raw: unknown;
    try {
      raw = JSON.parse(String(fd.get("targets") ?? "{}"));
    } catch {
      return { error: "Target anggota tidak valid." };
    }
    const parsed = z.record(z.string().uuid(), z.number().finite().nonnegative()).safeParse(raw);
    if (!parsed.success) return { error: "Target anggota tidak valid." };
    custom = parsed.data;
    if (method === "custom" && Object.values(custom).some((amount) => !Number.isSafeInteger(amount))) {
      return { error: "Target nominal harus Rupiah bulat." };
    }
    if (method === "percentage" && Object.values(custom).some((amount) => amount > 100 || Math.round(amount * 100) !== amount * 100)) {
      return { error: "Persentase harus antara 0–100 dengan maksimal 2 angka desimal." };
    }
  }

  const supabase = createClient();
  const { error } = await supabase.rpc("set_contribution_targets", {
    p_plan_id: planId,
    p_method: method,
    p_custom: custom,
  });
  if (error) return { error: mapRpcError(error.message) };
  return { ok: true, error: null };
}

/** Buat plan custom dengan rincian budget. */
export async function createCustomPlanAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const schema = z.object({
    name: z.string().min(1).max(120),
    description: z.string().max(2000).optional(),
    visibility: z.enum(["private", "public"]).default("private"),
    start_date: z.string().optional(),
    end_date: z.string().optional(),
    group_id: z.string().uuid().optional(),
    items: z.array(budgetItem).min(1),
  });
  let parsed;
  try {
    parsed = schema.parse({
      name: String(fd.get("name") ?? "").trim(),
      description: String(fd.get("description") ?? "").trim() || undefined,
      visibility: String(fd.get("visibility") ?? "private"),
      start_date: String(fd.get("start_date") ?? "") || undefined,
      end_date: String(fd.get("end_date") ?? "") || undefined,
      group_id: String(fd.get("group_id") ?? "") || undefined,
      items: JSON.parse(String(fd.get("items") ?? "[]")),
    });
  } catch {
    return { error: "Periksa nama dan rincian budget (nominal harus angka bulat positif)." };
  }
  const key = String(fd.get("idempotency_key") ?? "") || newIdempotencyKey();
  const supabase = createClient();
  const { data, error } = await supabase.rpc("create_custom_plan", {
    p_name: parsed.name,
    p_description: parsed.description ?? null,
    p_start_date: parsed.start_date ?? null,
    p_target_date: parsed.end_date ?? null,
    p_group_id: parsed.group_id ?? null,
    p_split_method: "equal",
    p_uses_cash_fund: true,
    p_budget_items: parsed.items as BudgetItemInput[],
    p_idempotency_key: key,
  });
  if (error) return { error: mapRpcError(error.message) };
  redirect(`/plans/${data as string}`);
}

export async function replaceBudgetItemsAction(_prev: PlanEditState, fd: FormData): Promise<PlanEditState> {
  const parsed = z.object({
    plan_id: z.string().uuid(),
    items: z.array(z.object({
      name: z.string().trim().min(1).max(120),
      est_amount: z.number().int().positive().safe(),
      category_id: z.string().uuid().nullable().optional(),
    })).min(1),
    reason: z.string().trim().max(500).optional(),
  }).safeParse({
    plan_id: String(fd.get("plan_id") ?? ""),
    items: (() => {
      try {
        return JSON.parse(String(fd.get("items") ?? "[]"));
      } catch {
        return null;
      }
    })(),
    reason: String(fd.get("reason") ?? ""),
  });
  if (!parsed.success) return { error: "Periksa nama dan nominal rincian budget. Minimal satu item harus valid." };

  const targetBudget = parsed.data.items.reduce((sum, item) => sum + item.est_amount, 0);
  if (!Number.isSafeInteger(targetBudget) || targetBudget <= 0) {
    return { error: "Total rincian budget harus berupa nominal Rupiah positif yang valid." };
  }

  const supabase = createClient();
  const { data: plan, error: planError } = await supabase
    .from("plans")
    .select("split_method")
    .eq("id", parsed.data.plan_id)
    .single();
  if (planError || !plan) return { error: "Plan tidak ditemukan atau kamu tidak memiliki akses." };

  let customTargets: Record<string, number> | null = null;
  if (plan.split_method !== "equal") {
    const { data: members, error: membersError } = await supabase
      .from("plan_members")
      .select("user_id, target_amount")
      .eq("plan_id", parsed.data.plan_id)
      .eq("status", "active")
      .order("user_id");
    if (membersError) return { error: "Target anggota tidak dapat dibaca untuk menyesuaikan total patungan." };
    if (!members?.length) return { error: "Plan belum memiliki anggota aktif untuk pembagian target." };
    try {
      customTargets = redistributeContributionTargets(targetBudget, members);
    } catch (error) {
      if (error instanceof RangeError) {
        return { error: "Target kontribusi saat ini tidak valid. Periksa kembali pembagian target anggota." };
      }
      throw error;
    }
  }

  const { error } = await supabase.rpc("replace_budget_items", {
    p_plan_id: parsed.data.plan_id,
    p_items: parsed.data.items.map((item, index) => ({ ...item, sort_order: index })),
    p_target_budget: targetBudget,
    p_reason: parsed.data.reason || null,
    p_custom_targets: customTargets,
  });
  if (error) return { error: mapRpcError(error.message) };
  return { ok: true, error: null };
}

export async function changePlanStatusAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const planId = String(fd.get("plan_id") ?? "");
  const status = String(fd.get("status") ?? "");
  const reason = String(fd.get("reason") ?? "") || null;
  const supabase = createClient();
  const { error } = await supabase.rpc("change_plan_status", {
    p_plan_id: planId,
    p_to: status,
    p_reason: reason,
  });
  if (error) return { error: mapRpcError(error.message) };
  return { ok: true, error: null };
}

export async function recordContributionAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const amount = parseRupiah(String(fd.get("amount") ?? ""));
  if (amount === null || amount <= 0) return { error: "Nominal harus angka bulat positif." };
  const supabase = createClient();
  const { error } = await supabase.rpc("record_contribution", {
    p_plan_id: String(fd.get("plan_id") ?? ""),
    p_member_id: String(fd.get("member_id") ?? ""),
    p_amount: amount,
    p_paid_at: String(fd.get("paid_at") ?? "") || null,
    p_method: String(fd.get("method") ?? "") || null,
    p_note: String(fd.get("note") ?? "") || null,
    p_idempotency_key: String(fd.get("idempotency_key") ?? "") || newIdempotencyKey(),
    p_proof_path: String(fd.get("proof_path") ?? "") || null,
  });
  if (error) return { error: mapRpcError(error.message) };
  return { ok: true, error: null };
}

export async function verifyContributionAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = createClient();
  const { error } = await supabase.rpc("verify_contribution", {
    p_contribution_id: String(fd.get("contribution_id") ?? ""),
    p_approve: String(fd.get("approve") ?? "true") === "true",
    p_reason: String(fd.get("reason") ?? "") || null,
  });
  if (error) return { error: mapRpcError(error.message) };
  return { ok: true, error: null };
}

export async function recordExpenseAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const amount = parseRupiah(String(fd.get("amount") ?? ""));
  if (amount === null || amount <= 0) return { error: "Nominal harus angka bulat positif." };
  const note = String(fd.get("note") ?? "").trim();
  if (note.length > 500) return { error: "Catatan maksimal 500 karakter." };
  const categoryId = String(fd.get("category_id") ?? "");
  const budgetItemId = String(fd.get("budget_item_id") ?? "");
  if (categoryId && !z.string().uuid().safeParse(categoryId).success) {
    return { error: "Kategori pengeluaran tidak valid." };
  }
  if (budgetItemId && !z.string().uuid().safeParse(budgetItemId).success) {
    return { error: "Item budget tidak valid." };
  }
  let splits;
  try {
    splits = z
      .array(z.object({ member_id: z.string().uuid(), amount: z.number().int().nonnegative() }))
      .parse(JSON.parse(String(fd.get("splits") ?? "[]")));
  } catch {
    return { error: "Pembagian tidak valid." };
  }
  const supabase = createClient();
  const { error } = await supabase.rpc("record_expense", {
    p_plan_id: String(fd.get("plan_id") ?? ""),
    p_name: String(fd.get("name") ?? "").trim(),
    p_amount: amount,
    p_spent_at: String(fd.get("spent_at") ?? "") || null,
    p_payer_type: String(fd.get("payer_type") ?? "fund"),
    p_payer_member_id: String(fd.get("payer_member_id") ?? "") || null,
    p_splits: splits,
    p_note: note || null,
    p_idempotency_key: String(fd.get("idempotency_key") ?? "") || newIdempotencyKey(),
    p_receipt_path: String(fd.get("proof_path") ?? "") || null,
    p_category_id: categoryId || null,
    p_budget_item_id: budgetItemId || null,
  });
  if (error) return { error: mapRpcError(error.message) };
  return { ok: true, error: null };
}

export async function reverseTransactionAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const planId = String(fd.get("plan_id") ?? "");
  const kind = String(fd.get("kind") ?? "");
  const transactionId = String(fd.get("transaction_id") ?? "");
  const reason = String(fd.get("reason") ?? "").trim();
  if (!z.string().uuid().safeParse(planId).success || !z.string().uuid().safeParse(transactionId).success) {
    return { error: "Transaksi tidak valid." };
  }
  if (!z.enum(["contribution", "expense", "settlement"]).safeParse(kind).success) {
    return { error: "Jenis transaksi tidak valid." };
  }
  if (!reason || reason.length > 500) return { error: "Alasan wajib diisi (maksimal 500 karakter)." };
  const supabase = createClient();
  const { error } = await supabase.rpc("reverse_transaction", {
    p_plan_id: planId,
    p_kind: kind,
    p_id: transactionId,
    p_reason: reason,
  });
  if (error) return { error: mapRpcError(error.message) };
  return { ok: true, error: null };
}

export async function recordSettlementAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const amount = parseRupiah(String(fd.get("amount") ?? ""));
  if (amount === null || amount <= 0) return { error: "Nominal harus angka bulat positif." };
  const supabase = createClient();
  const { error } = await supabase.rpc("record_settlement", {
    p_plan_id: String(fd.get("plan_id") ?? ""),
    p_from_member_id: String(fd.get("from_member_id") ?? ""),
    p_to_member_id: String(fd.get("to_member_id") ?? ""),
    p_amount: amount,
    p_type: String(fd.get("type") ?? "settlement"),
    p_paid_at: String(fd.get("paid_at") ?? "") || null,
    p_idempotency_key: String(fd.get("idempotency_key") ?? "") || newIdempotencyKey(),
    p_proof_path: String(fd.get("proof_path") ?? "") || null,
  });
  if (error) return { error: mapRpcError(error.message) };
  return { ok: true, error: null };
}

export async function confirmSettlementAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = createClient();
  const { error } = await supabase.rpc("confirm_settlement", {
    p_settlement_id: String(fd.get("settlement_id") ?? ""),
    p_confirm: String(fd.get("confirm") ?? "true") === "true",
    p_reason: String(fd.get("reason") ?? "") || null,
  });
  if (error) return { error: mapRpcError(error.message) };
  return { ok: true, error: null };
}

export interface JoinCodeState {
  error: string | null;
  code?: string;
  expiresAt?: string;
  planId?: string;
  planName?: string;
}

export async function joinViaCodeAction(_prev: JoinCodeState, fd: FormData): Promise<JoinCodeState> {
  const code = String(fd.get("code") ?? "").trim();
  if (!/^\d{8}$/.test(code)) return { error: "Masukkan kode gabung 8 digit." };
  const supabase = createClient();
  const { data, error } = await supabase.rpc("join_via_code", { p_code: code });
  if (error) return { error: mapRpcError(error.message) };
  const result = data as { id?: string; name?: string } | null;
  if (!result?.id) return { error: "Gagal bergabung ke plan." };
  return { error: null, planId: result.id, planName: result.name };
}

export async function rotateJoinCodeAction(_prev: JoinCodeState, fd: FormData): Promise<JoinCodeState> {
  const planId = String(fd.get("plan_id") ?? "");
  if (!z.string().uuid().safeParse(planId).success) return { error: "Plan tidak valid." };
  const supabase = createClient();
  const { data, error } = await supabase.rpc("rotate_join_code", { p_plan_id: planId });
  if (error) return { error: mapRpcError(error.message) };
  const result = data as { code?: string; expires_at?: string } | null;
  if (!result?.code || !result.expires_at) return { error: "Gagal membuat kode gabung." };
  return { error: null, code: result.code, expiresAt: result.expires_at };
}

export interface InviteState {
  error: string | null;
  token?: string;
}

export async function createInvitationAction(_prev: InviteState, fd: FormData): Promise<InviteState> {
  const planId = String(fd.get("plan_id") ?? "");
  const groupId = String(fd.get("group_id") ?? "");
  const maxUsesText = String(fd.get("max_uses") ?? "").trim();
  const maxUses = maxUsesText ? Number(maxUsesText) : null;
  if ((!planId && !groupId) || (planId && groupId)) {
    return { error: "Pilih plan atau grup untuk undangan ini." };
  }
  if (planId && !z.string().uuid().safeParse(planId).success) return { error: "Plan tidak valid." };
  if (groupId && !z.string().uuid().safeParse(groupId).success) return { error: "Grup tidak valid." };
  if (maxUses !== null && (!Number.isSafeInteger(maxUses) || maxUses < 1)) {
    return { error: "Batas pemakaian harus berupa bilangan bulat positif." };
  }
  const supabase = createClient();
  const { data, error } = await supabase.rpc("create_invitation", {
    p_plan_id: planId || null,
    p_group_id: groupId || null,
    p_max_uses: maxUses,
    p_expires_days: 7,
  });
  if (error) return { error: mapRpcError(error.message) };
  return { error: null, token: data as string };
}