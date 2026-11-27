"use server";
import { createClient } from "@/lib/supabase/server";

export interface MiscState {
  error: string | null;
  ok?: boolean;
}

export async function markAllNotificationsReadAction(): Promise<MiscState> {
  const supabase = createClient();
  const { error } = await supabase.rpc("mark_all_notifications_read");
  if (error) return { error: "Gagal menandai notifikasi." };
  return { ok: true, error: null };
}

export async function updateProfileAction(_prev: MiscState, fd: FormData): Promise<MiscState> {
  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { error: "Sesi berakhir. Masuk kembali." };

  const full_name = String(fd.get("full_name") ?? "").trim();
  if (full_name.length < 2) return { error: "Nama minimal 2 karakter." };

  const { error } = await supabase
    .from("profiles")
    .update({ full_name })
    .eq("id", userData.user.id);
  if (error) return { error: "Gagal menyimpan profil." };
  return { ok: true, error: null };
}