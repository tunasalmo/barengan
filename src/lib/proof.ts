import { createClient } from "@/lib/supabase/client";

const ALLOWED = ["image/jpeg", "image/png", "application/pdf"];
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB, selaras bucket proofs

/** Unggah bukti bayar ke bucket privat proofs (path plans/{planId}/...). Mengembalikan path objek. */
export async function uploadProof(planId: string, file: File): Promise<string> {
  if (!ALLOWED.includes(file.type)) throw new Error("Format bukti harus JPG, PNG, atau PDF.");
  if (file.size > MAX_BYTES) throw new Error("Ukuran bukti maksimal 5 MB.");
  const supabase = createClient();
  const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
  const path = `plans/${planId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from("proofs")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error("Gagal mengunggah bukti. Coba lagi.");
  return path;
}