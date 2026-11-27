"use server";

import { createClient } from "@/lib/supabase/server";

/** URL bertanda tangan (1 jam) untuk bukti privat. RLS Storage menegakkan keanggotaan plan. */
export async function getProofUrlAction(
  path: string,
): Promise<{ url: string | null; error: string | null }> {
  if (!path || !path.startsWith("plans/")) return { url: null, error: "Path bukti tidak valid." };
  const supabase = createClient();
  const { data, error } = await supabase.storage.from("proofs").createSignedUrl(path, 3600);
  if (error || !data) return { url: null, error: "Bukti tidak ditemukan atau kamu tidak punya akses." };
  return { url: data.signedUrl, error: null };
}