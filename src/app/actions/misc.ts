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
  const { error } = await supabase.rpc("mark_all_notifications_read");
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

  const { data: current } = await supabase
    .from("profiles")
    .select("avatar_path")
    .eq("id", user.id)
    .single();
  const oldPath = (current as { avatar_path: string | null } | null)?.avatar_path ?? null;

  const file = fd.get("avatar");
  const removeAvatar = String(fd.get("remove_avatar") ?? "") === "1";

  let nextPath: string | null | undefined;
  let uploadedPath: string | null = null;

  if (file instanceof File && file.size > 0) {
    if (!isAvatarMime(file.type)) return { error: "Format foto harus JPG, PNG, atau WebP." };
    if (file.size > AVATAR_MAX_BYTES) return { error: "Ukuran foto maksimal 2 MB." };
    const path = `${user.id}/avatar-${Date.now()}.${avatarExtension(file.type)}`;
    const { error: upErr } = await supabase.storage
      .from(AVATAR_BUCKET)
      .upload(path, file, { contentType: file.type, upsert: false, cacheControl: "31536000" });
    if (upErr) return { error: "Gagal mengunggah foto. Coba lagi." };
    uploadedPath = path;
    nextPath = path;
  } else if (removeAvatar) {
    nextPath = null;
  }

  const patch: { full_name: string; avatar_path?: string | null } = { full_name };
  if (nextPath !== undefined) patch.avatar_path = nextPath;

  const { error } = await supabase.from("profiles").update(patch).eq("id", user.id);
  if (error) {
    if (uploadedPath) await supabase.storage.from(AVATAR_BUCKET).remove([uploadedPath]);
    return { error: "Gagal menyimpan profil." };
  }

  if (nextPath !== undefined && oldPath && oldPath !== nextPath) {
    await supabase.storage.from(AVATAR_BUCKET).remove([oldPath]);
  }

  revalidatePath("/profile");
  revalidatePath("/", "layout");
  return { ok: true, error: null };
}