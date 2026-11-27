-- Barengan — tes RLS (PRD v1.2 §9.5). Jalankan: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

-- ============ FIXTURE (sebagai postgres) ============
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role, created_at, updated_at) values
  ('11111111-1111-1111-1111-111111111111', 'owner@test.local',    now(), '{"full_name":"Owi Owner"}',    'authenticated', 'authenticated', now(), now()),
  ('22222222-2222-2222-2222-222222222222', 'member@test.local',   now(), '{"full_name":"Mia Member"}',   'authenticated', 'authenticated', now(), now()),
  ('33333333-3333-3333-3333-333333333333', 'outsider@test.local', now(), '{"full_name":"Oto Outsider"}', 'authenticated', 'authenticated', now(), now()),
  ('44444444-4444-4444-4444-444444444444', 'admin@test.local',    now(), '{"full_name":"Ada Admin"}',    'authenticated', 'authenticated', now(), now());
update public.profiles set system_role = 'admin' where id = '44444444-4444-4444-4444-444444444444';

insert into public.plans (id, owner_id, name, target_budget, status) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Plan Satu', 6000000, 'planning'),
  ('aaaaaaaa-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'Plan Outsider', 1000000, 'planning');
insert into public.plan_members (plan_id, user_id, role, target_amount) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'owner', 6000000),
  ('aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'member', 0),
  ('aaaaaaaa-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'owner', 1000000);
insert into public.invitations (plan_id, token_hash, expires_at, created_by)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'hash-rahasia', now() + interval '7 days', '11111111-1111-1111-1111-111111111111');
insert into public.notifications (user_id, type, data) values
  ('22222222-2222-2222-2222-222222222222', 'test', '{}'),
  ('11111111-1111-1111-1111-111111111111', 'test', '{}');
insert into public.activity_logs (plan_id, actor_id, action) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'plan_created');

-- ============ SEBAGAI ANGGOTA (Mia) ============
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select ok(exists(select 1 from public.plans where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'anggota dapat membaca plan-nya');
select ok(not exists(select 1 from public.plans where id = 'aaaaaaaa-0000-0000-0000-000000000002'),
  'anggota tidak dapat membaca plan orang lain');
select ok(exists(select 1 from public.plan_members where plan_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'anggota dapat membaca daftar anggota');
select ok(exists(select 1 from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'anggota dapat membaca profil rekan satu plan');
select ok(not exists(select 1 from public.profiles where id = '33333333-3333-3333-3333-333333333333'),
  'anggota tidak dapat membaca profil orang luar');
select ok(not exists(select 1 from public.invitations where plan_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'anggota non-owner tidak dapat melihat undangan');
select ok(exists(select 1 from public.notifications where user_id = '22222222-2222-2222-2222-222222222222'),
  'notifikasi sendiri terlihat');
select ok(not exists(select 1 from public.notifications where user_id = '11111111-1111-1111-1111-111111111111'),
  'notifikasi orang lain tidak terlihat');
select ok(exists(select 1 from public.activity_logs where plan_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'anggota dapat membaca activity log plan-nya');

-- Tulis langsung ditolak (hanya lewat RPC)
select throws_ok($$ insert into public.plans (owner_id, name) values ('22222222-2222-2222-2222-222222222222', 'Coba') $$,
  '42501', null, 'INSERT plans langsung ditolak');
select throws_ok($$ update public.plans set name = 'Ubah' where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '42501', null, 'UPDATE plans langsung ditolak');
select throws_ok($$ insert into public.contributions (plan_id, member_id, created_by, amount)
  values ('aaaaaaaa-0000-0000-0000-000000000001',
    (select id from public.plan_members where plan_id = 'aaaaaaaa-0000-0000-0000-000000000001' and user_id = '22222222-2222-2222-2222-222222222222'),
    '22222222-2222-2222-2222-222222222222', 100000) $$,
  '42501', null, 'INSERT kontribusi langsung ditolak (harus lewat RPC)');
select throws_ok($$ insert into public.plan_members (plan_id, user_id) values ('aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333') $$,
  '42501', null, 'INSERT plan_members langsung ditolak');
select throws_ok($$ update public.profiles set system_role = 'admin' where id = '22222222-2222-2222-2222-222222222222' $$,
  '42501', null, 'pengguna tidak dapat menaikkan system_role sendiri');
select throws_ok($$ update public.notifications set data = '{}' where user_id = '22222222-2222-2222-2222-222222222222' $$,
  '42501', null, 'pengguna hanya boleh mengubah read_at notifikasi');
select lives_ok($$ update public.profiles set full_name = 'Mia Baru' where id = '22222222-2222-2222-2222-222222222222' $$,
  'pengguna dapat mengubah nama sendiri');
select lives_ok($$ update public.notifications set read_at = now() where user_id = '22222222-2222-2222-2222-222222222222' $$,
  'pengguna dapat menandai notifikasi dibaca');
select throws_ok($$ select * from public.rate_limits $$, '42501', null, 'rate_limits tidak dapat diakses langsung');

reset role;
reset request.jwt.claims;

-- ============ SEBAGAI ORANG LUAR (Oto) ============
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select ok(not exists(select 1 from public.plans where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'orang luar tidak dapat membaca plan privat');
select ok(not exists(select 1 from public.plan_members where plan_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'orang luar tidak dapat membaca anggota plan privat');
select ok(not exists(select 1 from public.contributions where plan_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'orang luar tidak dapat membaca kontribusi plan privat');
select ok(not exists(select 1 from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'orang luar tidak dapat membaca profil tanpa konteks bersama');
reset role;
reset request.jwt.claims;

-- ============ SEBAGAI ADMIN SISTEM (Ada) — ADM-04: tanpa akses blanket ============
set local role authenticated;
set local request.jwt.claims = '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';
select ok(not exists(select 1 from public.plans where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'Admin TIDAK dapat membaca plan yang bukan miliknya (ADM-04)');
select ok(not exists(select 1 from public.activity_logs where plan_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'Admin TIDAK dapat membaca activity log plan orang lain (ADM-04)');
select ok(exists(select 1 from public.categories), 'Admin dapat membaca kategori');
reset role;
reset request.jwt.claims;

-- ============ SEBAGAI OWNER (Owi) ============
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select ok(exists(select 1 from public.invitations where plan_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'Owner dapat melihat undangan plan-nya');
reset role;
reset request.jwt.claims;

-- ============ ANON ============
set local role anon;
select ok(exists(select 1 from public.categories where is_active), 'Guest dapat membaca kategori aktif');
select ok(not exists(select 1 from public.plans), 'Guest tidak dapat membaca plan');
reset role;

select * from finish();
rollback;