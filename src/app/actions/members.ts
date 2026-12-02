"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface MemberState {
  error: string | null;
  ok?: boolean;
}

function mapError(message: string): string {
  const m = message.toUpperCase();
  if (m.includes("FORBIDDEN") || m.includes("INSUFFICIENT_ROLE")) return "Kamu tidak punya izin untuk aksi ini.";
  if (m.includes("OWNER_MUST_TRANSFER")) return "Transfer kepemilikan dulu sebelum keluar.";
  if (m.includes("CANNOT_REMOVE_OWNER")) return "Pemilik tidak bisa dikeluarkan; transfer kepemilikan dulu.";
  if (m.includes("OBLIGATIONS_REMAIN") || m.includes("MEMBER_HAS_BALANCE")) return "Masih ada saldo/transaksi tertunda; selesaikan dulu.";
  if (m.includes("NOT_A_MEMBER") || m.includes("TARGET_NOT_MEMBER")) return "Anggota tidak ditemukan atau sudah tidak aktif.";
  if (m.includes("NO_CASH_FUND")) return "Plan ini tidak memakai kas bersama.";
  if (m.includes("INVALID_ROLE")) return "Peran tidak valid.";
  if (m.includes("EMAIL_NOT_VERIFIED")) return "Verifikasi email kamu terlebih dahulu.";
  return "Terjadi kesalahan. Coba lagi.";
}

/** Operasi keanggotaan plan (PRD §6.4). Semua lewat RPC atomik ber-RLS. */
export async function memberOperationAction(_prev: MemberState, fd: FormData): Promise<MemberState> {
  const op = String(fd.get("op") ?? "");
  const planId = String(fd.get("plan_id") ?? "");
  const userId = String(fd.get("user_id") ?? "");
  const supabase = createClient();

  let error: { message: string } | null = null;
  switch (op) {
    case "leave":
      ({ error } = await supabase.rpc("leave_plan", { p_plan_id: planId }));
      break;
    case "remove":
      ({ error } = await supabase.rpc("remove_plan_member", { p_plan_id: planId, p_user_id: userId }));
      break;
    case "transfer":
      ({ error } = await supabase.rpc("transfer_ownership", { p_plan_id: planId, p_to_user_id: userId }));
      break;
    case "role":
      ({ error } = await supabase.rpc("set_plan_role", {
        p_plan_id: planId,
        p_user_id: userId,
        p_role: String(fd.get("role") ?? "member"),
      }));
      break;
    case "fund_holder":
      ({ error } = await supabase.rpc("set_fund_holder", { p_plan_id: planId, p_user_id: userId }));
      break;
    default:
      return { error: "Operasi tidak dikenal." };
  }
  if (error) return { error: mapError(error.message) };
  if (op === "leave") {
    revalidatePath("/plans");
    redirect("/plans");
  }
  return { ok: true, error: null };
}