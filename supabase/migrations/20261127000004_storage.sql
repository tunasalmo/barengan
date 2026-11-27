-- Barengan — 04_storage: bucket privat + policy (PRD v1.2 §6.8, §9.5)
-- proofs: privat, path plans/{plan_id}/..., akses berdasarkan keanggotaan plan.
-- avatars/covers: publik-baca, tulis oleh pemilik/owner plan.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('proofs', 'proofs', false, 5242880, '{image/jpeg,image/png,application/pdf}'),
  ('avatars', 'avatars', true, 2097152, '{image/jpeg,image/png,image/webp}'),
  ('covers', 'covers', true, 5242880, '{image/jpeg,image/png,image/webp}')
on conflict (id) do nothing;

-- ============ PROOFS (privat) ============
create policy proofs_select_member on storage.objects
  for select to authenticated using (
    bucket_id = 'proofs'
    and (storage.foldername(name))[1] = 'plans'
    and public.is_plan_member(((storage.foldername(name))[2])::uuid)
  );

create policy proofs_insert_member on storage.objects
  for insert to authenticated with check (
    bucket_id = 'proofs'
    and (storage.foldername(name))[1] = 'plans'
    and public.is_plan_member(((storage.foldername(name))[2])::uuid)
  );

create policy proofs_update_member on storage.objects
  for update to authenticated using (
    bucket_id = 'proofs'
    and (storage.foldername(name))[1] = 'plans'
    and public.is_plan_member(((storage.foldername(name))[2])::uuid)
  );

create policy proofs_delete_member on storage.objects
  for delete to authenticated using (
    bucket_id = 'proofs'
    and (storage.foldername(name))[1] = 'plans'
    and public.is_plan_member(((storage.foldername(name))[2])::uuid)
  );

-- ============ AVATARS (publik-baca; tulis folder sendiri) ============
create policy avatars_select_all on storage.objects
  for select using (bucket_id = 'avatars');

create policy avatars_insert_own on storage.objects
  for insert to authenticated with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy avatars_update_own on storage.objects
  for update to authenticated using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy avatars_delete_own on storage.objects
  for delete to authenticated using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============ COVERS (publik-baca; tulis owner plan) ============
create policy covers_select_all on storage.objects
  for select using (bucket_id = 'covers');

create policy covers_insert_owner on storage.objects
  for insert to authenticated with check (
    bucket_id = 'covers'
    and (storage.foldername(name))[1] = 'plans'
    and public.is_plan_owner(((storage.foldername(name))[2])::uuid)
  );

create policy covers_update_owner on storage.objects
  for update to authenticated using (
    bucket_id = 'covers'
    and (storage.foldername(name))[1] = 'plans'
    and public.is_plan_owner(((storage.foldername(name))[2])::uuid)
  );

create policy covers_delete_owner on storage.objects
  for delete to authenticated using (
    bucket_id = 'covers'
    and (storage.foldername(name))[1] = 'plans'
    and public.is_plan_owner(((storage.foldername(name))[2])::uuid)
  );