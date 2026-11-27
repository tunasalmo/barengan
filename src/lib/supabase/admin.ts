import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Klien service-role — HANYA server (route handler OTP/admin).
 * Melewati RLS; jangan pernah diimpor ke kode sisi klien.
 */
export function createAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error("ADMIN_CLIENT_CLIENT_SIDE_FORBIDDEN");
  }
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SERVICE_ROLE_KEY_MISSING");
  return createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}