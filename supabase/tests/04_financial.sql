-- Barengan — tes RPC keuangan 05_financial (PRD v1.2 §8.6, §8.7). Jalankan: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

-- ============ FIXTURE (uuid heksadesimal valid) ============
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role, created_at, updated_at) values
  ('11111111-1111-1111-1111-111111111111', 'owner@test.local', now(), '{"full_name":"Owi"}', 'authenticated', 'authenticated', now(), now()),
  ('22222222-2222-2222-2222-222222222222', 'treas@test.local', now(), '{"full_name":"Tria"}', 'authenticated', 'authenticated', now(), now()),
  ('33333333-3333-3333-3333-333333333333', 'member@test.local', now(), '{"full_name":"Mia"}', 'authenticated', 'authenticated', now(), now());

insert into public.plans (id, owner_id, name, target_budget, status, split_method, uses_cash_fund, fund_holder_id)
  values ('aaaaaaaa-0000-0000-0000-00000000000a', '11111111-1111-1111-1111-111111111111',
    'Plan Keuangan', 900000, 'in_progress', 'equal', true, '11111111-1111-1111-1111-111111111111');
insert into public.plan_members (id, plan_id, user_id, role, target_amount) values
  ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', '11111111-1111-1111-1111-111111111111', 'owner', 300000),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a', '22222222-2222-2222-2222-222222222222', 'treasurer', 300000),
  ('bbbbbbbb-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-00000000000a', '33333333-3333-3333-3333-333333333333', 'member', 300000);

create table pg_temp._ids (k text primary key, id uuid);

-- ============ KONTRIBUSI: catat sendiri → pending, self_confirmed ============
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
insert into pg_temp._ids(k, id)
  select 'c1', public.record_contribution('aaaaaaaa-0000-0000-0000-00000000000a',
    'bbbbbbbb-0000-0000-0000-000000000003', 100000, null, 'transfer', 'setoran mia',
    'cccccccc-0000-0000-0000-000000000001');
reset role; reset request.jwt.claims;
select is((select status from public.contributions where id=(select id from pg_temp._ids where k='c1')), 'pending', 'setoran baru berstatus pending');
select is((select self_confirmed from public.contributions where id=(select id from pg_temp._ids where k='c1')), true, 'setoran sendiri ditandai self_confirmed');
select is((select note from public.contributions where id=(select id from pg_temp._ids where k='c1')), 'setoran mia', 'catatan tersimpan');

-- Idempotency: key sama → id sama, tidak menambah baris
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
insert into pg_temp._ids(k, id)
  select 'c1b', public.record_contribution('aaaaaaaa-0000-0000-0000-00000000000a',
    'bbbbbbbb-0000-0000-0000-000000000003', 100000, null, 'transfer', null,
    'cccccccc-0000-0000-0000-000000000001');
reset role; reset request.jwt.claims;
select is((select id from pg_temp._ids where k='c1b'), (select id from pg_temp._ids where k='c1'), 'idempotency mengembalikan id yang sama');
select is((select count(*) from public.contributions where plan_id='aaaaaaaa-0000-0000-0000-00000000000a'), 1::bigint, 'tidak ada baris ganda');

-- ============ VERIFIKASI: larangan diri + peran ============
-- Owner mencatat setoran untuk Mia (created_by = owner)
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
insert into pg_temp._ids(k, id)
  select 'c2', public.record_contribution('aaaaaaaa-0000-0000-0000-00000000000a',
    'bbbbbbbb-0000-0000-0000-000000000003', 200000, null, 'cash', null,
    'cccccccc-0000-0000-0000-000000000002');
reset role; reset request.jwt.claims;
-- Owner mencoba verifikasi setoran yang ia catat sendiri → SELF_VERIFY
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_matching($$ select public.verify_contribution((select id from pg_temp._ids where k='c2'), true) $$,
  'SELF_VERIFY', 'pencatat tidak boleh memverifikasi setoran sendiri');
reset role; reset request.jwt.claims;
-- Anggota aktif lain (bukan pencatat) dapat memverifikasi setoran yang dicatat owner → paid
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select public.verify_contribution((select id from pg_temp._ids where k='c2'), true);
reset role; reset request.jwt.claims;
select is((select status from public.contributions where id=(select id from pg_temp._ids where k='c2')), 'paid', 'verifikasi silang membuat setoran paid');
-- Verifikasi ulang → ALREADY_PROCESSED
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select throws_matching($$ select public.verify_contribution((select id from pg_temp._ids where k='c2'), true) $$,
  'ALREADY_PROCESSED', 'setoran terproses tidak bisa diverifikasi ulang');
reset role; reset request.jwt.claims;
-- Anggota biasa tidak dapat memverifikasi setoran yang dicatat bendahara
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
insert into pg_temp._ids(k, id)
  select 'c3', public.record_contribution('aaaaaaaa-0000-0000-0000-00000000000a',
    'bbbbbbbb-0000-0000-0000-000000000003', 50000, null, 'cash', null,
    'cccccccc-0000-0000-0000-000000000003');
reset role; reset request.jwt.claims;
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select throws_matching($$ select public.verify_contribution((select id from pg_temp._ids where k='c3'), true) $$,
  'INSUFFICIENT_ROLE', 'anggota biasa tidak memverifikasi setoran yang dicatat bendahara');
reset role; reset request.jwt.claims;
-- Tolak tanpa alasan → REASON_REQUIRED
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select throws_matching($$ select public.verify_contribution((select id from pg_temp._ids where k='c1'), false, null) $$,
  'REASON_REQUIRED', 'penolakan wajib menyertakan alasan');
reset role; reset request.jwt.claims;

-- ============ PENGELUARAN: equal split otomatis + guard ============
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
insert into pg_temp._ids(k, id)
  select 'e1', public.record_expense('aaaaaaaa-0000-0000-0000-00000000000a', 'Konsumsi', 300000, null, 'fund', null, null, null,
    'cccccccc-0000-0000-0000-000000000003');
reset role; reset request.jwt.claims;
select is((select count(*) from public.expense_splits where expense_id=(select id from pg_temp._ids where k='e1')), 3::bigint, 'equal split otomatis ke 3 anggota aktif');
select is((select sum(amount) from public.expense_splits where expense_id=(select id from pg_temp._ids where k='e1')), 300000::bigint, 'Σ tanggungan = nominal pengeluaran');
-- Split manual jumlah salah → SPLIT_SUM_MISMATCH
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_matching($$ select public.record_expense('aaaaaaaa-0000-0000-0000-00000000000a', 'Salah Split', 100000, null, 'fund', null,
  '[{"member_id":"bbbbbbbb-0000-0000-0000-000000000001","amount":60000},{"member_id":"bbbbbbbb-0000-0000-0000-000000000002","amount":30000}]'::jsonb, null, null) $$,
  'SPLIT_SUM_MISMATCH', 'split manual yang jumlahnya salah ditolak');
reset role; reset request.jwt.claims;
-- Anggota biasa mencatat pengeluaran kas → INSUFFICIENT_ROLE
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select throws_matching($$ select public.record_expense('aaaaaaaa-0000-0000-0000-00000000000a', 'Kas oleh anggota', 100000, null, 'fund', null, null, null, null) $$,
  'INSUFFICIENT_ROLE', 'anggota biasa tidak boleh mencatat pengeluaran kas');
reset role; reset request.jwt.claims;

-- ============ CATATAN, KATEGORI, DAN ITEM BUDGET ============
insert into public.plan_budgets (id, plan_id, name, est_amount, sort_order)
  values ('dddddddd-0000-0000-0000-000000000001',
    'aaaaaaaa-0000-0000-0000-00000000000a', 'Parkir', 50000, 0);
insert into public.categories (id, name, type) values
  ('eeeeeeee-0000-0000-0000-000000000001', 'Kategori bukan pengeluaran', 'plan')
on conflict (name, type) do nothing;
insert into public.plans (id, owner_id, name, target_budget, status, split_method, uses_cash_fund, fund_holder_id)
  values ('aaaaaaaa-0000-0000-0000-00000000000b', '11111111-1111-1111-1111-111111111111',
    'Plan Lain', 50000, 'in_progress', 'equal', true, '11111111-1111-1111-1111-111111111111');
insert into public.plan_budgets (id, plan_id, name, est_amount, sort_order)
  values ('dddddddd-0000-0000-0000-000000000002',
    'aaaaaaaa-0000-0000-0000-00000000000b', 'Budget Plan Lain', 50000, 0);
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
insert into pg_temp._ids(k, id)
  select 'e2', public.record_expense(
    p_plan_id => 'aaaaaaaa-0000-0000-0000-00000000000a',
    p_name => 'Parkir acara',
    p_amount => 10000,
    p_payer_type => 'fund',
    p_note => 'Parkir kendaraan panitia',
    p_category_id => (select id from public.categories where name = 'Lainnya' and type = 'expense'),
    p_budget_item_id => 'dddddddd-0000-0000-0000-000000000001');
reset role; reset request.jwt.claims;
select is((select description from public.expenses where id=(select id from pg_temp._ids where k='e2')),
  'Parkir kendaraan panitia', 'catatan pengeluaran tersimpan');
select is((select category_id from public.expenses where id=(select id from pg_temp._ids where k='e2')),
  (select id from public.categories where name = 'Lainnya' and type = 'expense'), 'kategori pengeluaran tersimpan');
select is((select budget_item_id from public.expenses where id=(select id from pg_temp._ids where k='e2')),
  'dddddddd-0000-0000-0000-000000000001'::uuid, 'item budget tersimpan');
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_matching($$ select public.record_expense(
  p_plan_id => 'aaaaaaaa-0000-0000-0000-00000000000a',
  p_name => 'Kategori plan',
  p_amount => 10000,
  p_payer_type => 'fund',
  p_category_id => (select id from public.categories
    where name = 'Kategori bukan pengeluaran' and type = 'plan')) $$,
  'INVALID_CATEGORY', 'kategori plan tidak bisa dipakai untuk pengeluaran');
select throws_matching($$ select public.record_expense(
  p_plan_id => 'aaaaaaaa-0000-0000-0000-00000000000a',
  p_name => 'Budget dari plan lain',
  p_amount => 10000,
  p_payer_type => 'fund',
  p_budget_item_id => 'dddddddd-0000-0000-0000-000000000002') $$,
  'INVALID_BUDGET_ITEM', 'item budget yang tidak termasuk plan ditolak');
reset role; reset request.jwt.claims;

-- ============ SETTLEMENT: konfirmasi penerima + larangan diri ============
-- Mia mencatat transfer dirinya → owner (created_by = Mia)
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
insert into pg_temp._ids(k, id)
  select 's1', public.record_settlement('aaaaaaaa-0000-0000-0000-00000000000a',
    'bbbbbbbb-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000001', 50000, 'settlement', null,
    'cccccccc-0000-0000-0000-000000000004');
reset role; reset request.jwt.claims;
select is((select status from public.settlements where id=(select id from pg_temp._ids where k='s1')), 'pending', 'transfer baru berstatus pending');
-- Penerima (owner, bukan pencatat) mengonfirmasi → paid
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select public.confirm_settlement((select id from pg_temp._ids where k='s1'), true);
reset role; reset request.jwt.claims;
select is((select status from public.settlements where id=(select id from pg_temp._ids where k='s1')), 'paid', 'konfirmasi penerima membuat transfer paid');
-- Owner mencatat transfer ke dirinya sendiri lalu konfirmasi → SELF_CONFIRM
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
insert into pg_temp._ids(k, id)
  select 's2', public.record_settlement('aaaaaaaa-0000-0000-0000-00000000000a',
    'bbbbbbbb-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000001', 10000, 'settlement', null,
    'cccccccc-0000-0000-0000-000000000005');
select throws_matching($$ select public.confirm_settlement((select id from pg_temp._ids where k='s2'), true) $$,
  'SELF_CONFIRM', 'pencatat tidak boleh mengonfirmasi transfer sendiri');
reset role; reset request.jwt.claims;
-- Transfer ke diri sendiri (from = to) → SAME_MEMBER
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_matching($$ select public.record_settlement('aaaaaaaa-0000-0000-0000-00000000000a',
  'bbbbbbbb-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 10000) $$,
  'SAME_MEMBER', 'transfer ke anggota yang sama ditolak');
reset role; reset request.jwt.claims;

-- ============ INVARIAN Σ saldo = 0 setelah transaksi terkonfirmasi ============
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((public.compute_balances('aaaaaaaa-0000-0000-0000-00000000000a')->>'sum')::bigint, 0::bigint, 'Σ saldo bersih tetap 0');
reset role; reset request.jwt.claims;

select * from finish();
rollback;