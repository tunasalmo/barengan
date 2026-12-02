"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { AVATAR_MAX_BYTES, avatarExtension, isAvatarMime } from "@/lib/avatar";

export interface GroupActionState {
  error: string | null;
  ok?: boolean;
}

function mapGroupError(message: string): string {
  const m = message.toUpperCase();
  if (m.includes("FORBIDDEN")) return "Kamu tidak punya izin untuk aksi ini.";
  if (m.includes("OWNER_MUST_TRANSFER")) return "Pemilik grup tidak bisa keluar dari grup.";
  if (m.includes("CANNOT_REMOVE_OWNER")) return "Pemilik grup tidak bisa dikeluarkan.";
  if (m.includes("CANNOT_CHANGE_OWNER_ROLE")) return "Peran pemilik grup tidak dapat diubah.";
  if (m.includes("NOT_A_MEMBER")) return "Anggota grup tidak ditemukan atau sudah tidak aktif.";
  if (m.includes("INVALID_NAME")) return "Nama grup wajib diisi (maksimal 100 karakter).";
  if (m.includes("GROUP_ARCHIVED")) return "Grup sudah diarsipkan.";
  if (m.includes("INVALID_PHOTO_PATH")) return "Foto grup tidak valid.";
  return "Terjadi kesalahan. Coba lagi.";
}

export async function createGroupAction(_prev: GroupActionState, fd: FormData): Promise<GroupActionState> {
  const parsed = z.object({
    name: z.string().trim().min(1).max(100),
    description: z.string().max(2000),
  }).safeParse({
    name: String(fd.get("name") ?? ""),
    description: String(fd.get("description") ?? ""),
  });
  if (!parsed.success) return { error: "Nama grup wajib diisi (maksimal 100 karakter)." };

  const supabase = createClient();
  const { data, error } = await supabase.rpc("create_group", {
    p_name: parsed.data.name,
    p_description: parsed.data.description,
  });
  if (error) return { error: mapGroupError(error.message) };
  if (typeof data !== "string") return { error: "Grup tidak berhasil dibuat." };
  revalidatePath("/groups");
  redirect(`/groups/${data}`);
}

export async function updateGroupAction(_prev: GroupActionState, fd: FormData): Promise<GroupActionState> {
  const parsed = z.object({
    group_id: z.string().uuid(),
    name: z.string().trim().min(1).max(100),
    description: z.string().max(2000),
  }).safeParse({
    group_id: String(fd.get("group_id") ?? ""),
    name: String(fd.get("name") ?? ""),
    description: String(fd.get("description") ?? ""),
  });
  if (!parsed.success) return { error: "Periksa kembali nama dan deskripsi grup." };

  const supabase = createClient();
  const { error } = await supabase.rpc("update_group", {
    p_group_id: parsed.data.group_id,
    p_name: parsed.data.name,
    p_description: parsed.data.description,
  });
  if (error) return { error: mapGroupError(error.message) };
  revalidatePath("/groups");
  revalidatePath(`/groups/${parsed.data.group_id}`);
  return { ok: true, error: null };
}

export async function updateGroupPhotoAction(_prev: GroupActionState, fd: FormData): Promise<GroupActionState> {
  const groupId = String(fd.get("group_id") ?? "");
  if (!z.string().uuid().safeParse(groupId).success) return { error: "Grup tidak valid." };
  const file = fd.get("photo");
  const clearPhoto = String(fd.get("clear_photo") ?? "") === "true";
  if (!clearPhoto && (!(file instanceof File) || file.size === 0)) {
    return { error: "Pilih file foto atau gunakan tombol hapus foto." };
  }
  if (file instanceof File && file.size > AVATAR_MAX_BYTES) return { error: "Ukuran foto maksimal 2 MB." };
  if (file instanceof File && file.size > 0 && !isAvatarMime(file.type)) {
    return { error: "Format foto harus JPG, PNG, atau WebP." };
  }

  const supabase = createClient();
  const { data: current, error: currentError } = await supabase
    .from("groups")
    .select("name, description, photo")
    .eq("id", groupId)
    .single();
  if (currentError || !current) return { error: "Grup tidak ditemukan atau kamu tidak punya akses." };

  let uploadedPath: string | null = null;
  if (!clearPhoto && file instanceof File) {
    uploadedPath = `groups/${groupId}/group-${crypto.randomUUID()}.${avatarExtension(file.type)}`;
    const { error } = await supabase.storage
      .from("covers")
      .upload(uploadedPath, file, { contentType: file.type, upsert: false, cacheControl: "31536000" });
    if (error) return { error: "Gagal mengunggah foto grup. Coba lagi." };
  }

  const { error } = await supabase.rpc("update_group", {
    p_group_id: groupId,
    p_name: current.name,
    p_description: current.description,
    p_photo: uploadedPath,
    p_clear_photo: clearPhoto,
  });
  if (error) {
    if (uploadedPath) await supabase.storage.from("covers").remove([uploadedPath]);
    return { error: mapGroupError(error.message) };
  }

  if (current.photo?.startsWith(`groups/${groupId}/`) && current.photo !== uploadedPath) {
    const { error: cleanupError } = await supabase.storage.from("covers").remove([current.photo]);
    if (cleanupError) return { error: "Foto baru tersimpan, tetapi foto lama gagal dihapus." };
  }
  revalidatePath("/groups");
  revalidatePath(`/groups/${groupId}`);
  return { ok: true, error: null };
}

export async function groupOperationAction(_prev: GroupActionState, fd: FormData): Promise<GroupActionState> {
  const groupId = String(fd.get("group_id") ?? "");
  const op = String(fd.get("op") ?? "");
  const userId = String(fd.get("user_id") ?? "");
  if (!z.string().uuid().safeParse(groupId).success) return { error: "Grup tidak valid." };
  if ((op === "remove" || op === "role") && !z.string().uuid().safeParse(userId).success) {
    return { error: "Anggota tidak valid." };
  }
  const supabase = createClient();

  let error: { message: string } | null = null;
  switch (op) {
    case "leave":
      ({ error } = await supabase.rpc("leave_group", { p_group_id: groupId }));
      break;
    case "remove":
      ({ error } = await supabase.rpc("remove_group_member", { p_group_id: groupId, p_user_id: userId }));
      break;
    case "role": {
      const role = String(fd.get("role") ?? "");
      if (!z.enum(["admin", "member"]).safeParse(role).success) return { error: "Peran anggota tidak valid." };
      ({ error } = await supabase.rpc("set_group_member_role", {
        p_group_id: groupId,
        p_user_id: userId,
        p_role: role,
      }));
      break;
    }
    case "archive":
      ({ error } = await supabase.rpc("archive_group", { p_group_id: groupId }));
      break;
    default:
      return { error: "Operasi grup tidak dikenal." };
  }
  if (error) return { error: mapGroupError(error.message) };

  revalidatePath("/groups");
  revalidatePath(`/groups/${groupId}`);
  if (op === "leave") redirect("/groups");
  return { ok: true, error: null };
}
