-- Barengan — 06_grants_fix: perbaikan hak akses fungsi policy & service_role
--
-- MASALAH: versi awal 02_rls.sql memberi `grant execute` pada fungsi helper policy
-- (is_plan_member, shares_context, dst.) SEBELUM blok `revoke all ... from authenticated`,
-- sehingga grant tersebut langsung terhapus. Akibatnya setiap query ke tabel ber-RLS
-- gagal dengan error:
--   permission denied for function public.shares_context
--   permission denied for function public.is_plan_member
-- dan aplikasi masuk redirect loop setelah mendaftar (profil tidak terbaca).
--
-- Migrasi ini mengembalikan hak akses tersebut. Idempoten — aman dijalankan berulang.
-- Untuk instalasi baru, 02_rls.sql sudah diperbaiki; file ini tidak merusak apa pun.

-- 1. Fungsi helper yang dipakai di policy RLS
grant execute on function public.is_plan_member(uuid) to authenticated, anon, service_role;
grant execute on function public.plan_role(uuid) to authenticated, anon, service_role;
grant execute on function public.is_plan_owner(uuid) to authenticated, anon, service_role;
grant execute on function public.is_group_member(uuid) to authenticated, anon, service_role;
grant execute on function public.is_group_admin(uuid) to authenticated, anon, service_role;
grant execute on function public.is_admin() to authenticated, anon, service_role;
grant execute on function public.shares_context(uuid) to authenticated, service_role;

-- 2. service_role (dipakai src/lib/supabase/admin.ts) butuh akses penuh eksplisit.
--    RLS tidak berlaku untuk role ini, tetapi hak tabel/sequence/fungsi tetap wajib ada.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- 3. Pastikan rate limiter tetap bisa dipanggil dari server (anon dipakai saat pra-login).
grant execute on function public.check_rate_limit(text, integer, integer) to anon, authenticated;
