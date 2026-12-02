"use server";
import { revalidatePath } from "next/cache";
import { AVATAR_BUCKET, AVATAR_MAX_BYTES, avatarExtension, isAvatarMime } from "@/lib/avatar";
import { createClient } from "@/lib/supabase/server";

export interface MiscState {
  error: string | null;
  ok?: boolean;
}

export async function markAllNotificationsReadAction(): Promise<MiscState> {
  const supabase = createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return { error: "Sesi berakhir. Masuk kembali." };

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", userData.user.id)
    .is("read_at", null);
  if (error) return { error: "Gagal menandai notifikasi." };
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
  return { ok: true, error: null };
}

/** Tandai satu notifikasi sudah dibaca (hanya milik pengguna). */
export async function markNotificationReadAction(id: string): Promise<MiscState> {
  const supabase = createClient();
  const { error } = await supabase.rpc("mark_notification_read", { p_id: id });
  if (error) return { error: "Gagal menandai notifikasi." };
  return { ok: true, error: null };
}

export async function updateProfileAction(_prev: MiscState, fd: FormData): Promise<MiscState> {
  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return { error: "Sesi berakhir. Masuk kembali." };

  const full_name = String(fd.get("full_name") ?? "").trim();
  if (full_name.length < 2) return { error: "Nama minimal 2 karakter." };

  const { error } = await supabase.from("profiles").update({ full_name }).eq("id", user.id);
  if (error) return { error: "Gagal menyimpan profil." };

  revalidatePath("/profile");
  revalidatePath("/", "layout");
  return { ok: true, error: null };
}

/** Unggah/ganti foto profil; file lama dihapus setelah update berhasil. */
export async function updateAvatarAction(fd: FormData): Promise<MiscState> {
  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return { error: "Sesi berakhir. Masuk kembali." };

  const file = fd.get("avatar");
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih file foto terlebih dahulu." };
  if (!isAvatarMime(file.type)) return { error: "Format foto harus JPG, PNG, atau WebP." };
  if (file.size > AVATAR_MAX_BYTES) return { error: "Ukuran foto maksimal 2 MB." };

  const { data: current } = await supabase
    .from("profiles")
    .select("avatar_path")
    .eq("id", user.id)
    .single();
  const oldPath = (current as { avatar_path: string | null } | null)?.avatar_path ?? null;

  const path = `${user.id}/avatar-${Date.now()}.${avatarExtension(file.type)}`;
  const { error: upErr } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false, cacheControl: "31536000" });
  if (upErr) return { error: "Gagal mengunggah foto. Coba lagi." };

  const { error } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", user.id);
  if (error) {
    await supabase.storage.from(AVATAR_BUCKET).remove([path]);
    return { error: "Gagal menyimpan foto profil." };
  }

  if (oldPath && oldPath !== path) {
    await supabase.storage.from(AVATAR_BUCKET).remove([oldPath]);
  }

  revalidatePath("/profile");
  revalidatePath("/", "layout");
  return { ok: true, error: null };
}

/** Hapus foto profil (kembali ke inisial nama). */
export async function removeAvatarAction(): Promise<MiscState> {
  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return { error: "Sesi berakhir. Masuk kembali." };

  const { data: current } = await supabase
    .from("profiles")
    .select("avatar_path")
    .eq("id", user.id)
    .single();
  const oldPath = (current as { avatar_path: string | null } | null)?.avatar_path ?? null;

  const { error } = await supabase.from("profiles").update({ avatar_path: null }).eq("id", user.id);
  if (error) return { error: "Gagal menghapus foto profil." };

  if (oldPath) await supabase.storage.from(AVATAR_BUCKET).remove([oldPath]);

  revalidatePath("/profile");
  revalidatePath("/", "layout");
  return { ok: true, error: null };
}