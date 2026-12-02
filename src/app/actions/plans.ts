"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { newIdempotencyKey } from "@/lib/utils";
import { parseRupiah } from "@/lib/domain/money";
import type { BudgetItemInput } from "@/lib/types";

export interface ActionState {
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
  if (m.includes("PLAN_NOT_ACTIVE")) return "Pengeluaran hanya bisa dicatat saat plan berjalan.";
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

/** Buat plan custom dengan rincian budget. */
export async function createCustomPlanAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const schema = z.object({
    name: z.string().min(1).max(120),
    description: z.string().max(2000).optional(),
    visibility: z.enum(["private", "public"]).default("private"),
    start_date: z.string().optional(),
    end_date: z.string().optional(),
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
    p_split_method: "equal",
    p_uses_cash_fund: true,
    p_budget_items: parsed.items as BudgetItemInput[],
    p_idempotency_key: key,
  });
  if (error) return { error: mapRpcError(error.message) };
  redirect(`/plans/${data as string}`);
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
    p_note: String(fd.get("note") ?? "") || null,
    p_idempotency_key: String(fd.get("idempotency_key") ?? "") || newIdempotencyKey(),
    p_receipt_path: String(fd.get("proof_path") ?? "") || null,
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
  const supabase = createClient();
  const { data, error } = await supabase.rpc("create_invitation", {
    p_plan_id: String(fd.get("plan_id") ?? ""),
    p_max_uses: fd.get("max_uses") ? Number(fd.get("max_uses")) : null,
    p_expires_days: 7,
  });
  if (error) return { error: mapRpcError(error.message) };
  return { error: null, token: data as string };
}