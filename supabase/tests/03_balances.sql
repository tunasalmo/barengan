-- Barengan — tes saldo, pelunasan, invarian ledger (PRD v1.2 §8). Jalankan: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

-- ============ FIXTURE ============
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role, created_at, updated_at) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local', now(), '{"full_name":"Andi"}', 'authenticated', 'authenticated', now(), now()),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local', now(), '{"full_name":"Budi"}', 'authenticated', 'authenticated', now(), now()),
  ('33333333-3333-3333-3333-333333333333', 'c@test.local', now(), '{"full_name":"Cici"}', 'authenticated', 'authenticated', now(), now()),
  ('44444444-4444-4444-4444-444444444444', 'd@test.local', now(), '{"full_name":"Dedi"}', 'authenticated', 'authenticated', now(), now());

insert into public.plans (id, owner_id, name, target_budget, status, split_method, uses_cash_fund, fund_holder_id)
  values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
    'Plan Saldo', 6000000, 'in_progress', 'equal', true, '11111111-1111-1111-1111-111111111111');
insert into public.plan_members (plan_id, user_id, role, target_amount) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'owner', 1500000),
  ('aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'member', 1500000),
  ('aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'member', 1500000),
  ('aaaaaaaa-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'member', 1500000);

-- Kontribusi terkonfirmasi 1.500.000 tiap orang (verifikasi silang, bukan diri sendiri)
insert into public.contributions (plan_id, member_id, created_by, amount, status, verified_by, verified_at, paid_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', (select id from public.plan_members where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and user_id='11111111-1111-1111-1111-111111111111'), '11111111-1111-1111-1111-111111111111', 1500000, 'paid', '22222222-2222-2222-2222-222222222222', now(), current_date),
  ('aaaaaaaa-0000-0000-0000-000000000001', (select id from public.plan_members where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and user_id='22222222-2222-2222-2222-222222222222'), '22222222-2222-2222-2222-222222222222', 1500000, 'paid', '11111111-1111-1111-1111-111111111111', now(), current_date),
  ('aaaaaaaa-0000-0000-0000-000000000001', (select id from public.plan_members where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and user_id='33333333-3333-3333-3333-333333333333'), '33333333-3333-3333-3333-333333333333', 1500000, 'paid', '11111111-1111-1111-1111-111111111111', now(), current_date),
  ('aaaaaaaa-0000-0000-0000-000000000001', (select id from public.plan_members where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and user_id='44444444-4444-4444-4444-444444444444'), '44444444-4444-4444-4444-444444444444', 1500000, 'paid', '11111111-1111-1111-1111-111111111111', now(), current_date);

-- Pengeluaran dari kas 5.000.000 dibagi rata 1.250.000
insert into public.expenses (plan_id, name, amount, payer_type, created_by)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'Pengeluaran Kas', 5000000, 'fund', '11111111-1111-1111-1111-111111111111');
insert into public.expense_splits (expense_id, member_id, amount)
  select (select id from public.expenses where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and name='Pengeluaran Kas'), pm.id, 1250000
  from public.plan_members pm where pm.plan_id='aaaaaaaa-0000-0000-0000-000000000001';

-- Pengeluaran pribadi Budi 400.000 dibagi rata 100.000
insert into public.expenses (plan_id, name, amount, payer_type, payer_member_id, created_by)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'Pengeluaran Budi', 400000, 'member',
    (select id from public.plan_members where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and user_id='22222222-2222-2222-2222-222222222222'),
    '22222222-2222-2222-2222-222222222222');
insert into public.expense_splits (expense_id, member_id, amount)
  select (select id from public.expenses where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and name='Pengeluaran Budi'), pm.id, 100000
  from public.plan_members pm where pm.plan_id='aaaaaaaa-0000-0000-0000-000000000001';

-- ============ HELPER (security invoker; dipanggil sebagai anggota) ============
create function pg_temp.net_of(p_plan uuid, p_user uuid) returns bigint language sql stable as $$
  select (m->>'net')::bigint from jsonb_array_elements(public.compute_balances(p_plan)->'members') m
  where (m->>'user_id')::uuid = p_user $$;
create function pg_temp.fund_of(p_plan uuid) returns bigint language sql stable as $$
  select (public.compute_balances(p_plan)->>'fund_remaining')::bigint $$;
create function pg_temp.sum_of(p_plan uuid) returns bigint language sql stable as $$
  select (public.compute_balances(p_plan)->>'sum')::bigint $$;
create function pg_temp.transfer_amt(p_plan uuid, p_from uuid, p_to uuid) returns bigint language sql stable as $$
  select coalesce((t->>'amount')::bigint, 0)
  from jsonb_array_elements(public.suggest_settlements(p_plan)->'transfers') t
  join public.plan_members fm on fm.id = (t->>'from_member_id')::uuid
  join public.plan_members tm on tm.id = (t->>'to_member_id')::uuid
  where fm.user_id = p_from and tm.user_id = p_to $$;

-- ============ SALDO AWAL (contoh PRD §8.4) ============
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is(pg_temp.net_of('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111'), -850000::bigint, 'saldo Andi (pemegang kas) = -850.000');
select is(pg_temp.net_of('aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222'), 550000::bigint, 'saldo Budi = +550.000');
select is(pg_temp.net_of('aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333'), 150000::bigint, 'saldo Cici = +150.000');
select is(pg_temp.net_of('aaaaaaaa-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444'), 150000::bigint, 'saldo Dedi = +150.000');
select is(pg_temp.sum_of('aaaaaaaa-0000-0000-0000-000000000001'), 0::bigint, 'invarian Σ saldo bersih = 0');
select is(pg_temp.fund_of('aaaaaaaa-0000-0000-0000-000000000001'), 1000000::bigint, 'sisa dana kas = 1.000.000');

-- Rekomendasi pelunasan: 3 transfer dari Andi
select is((select (public.suggest_settlements('aaaaaaaa-0000-0000-0000-000000000001')->>'count')::integer), 3, 'rekomendasi = 3 transfer');
select is(pg_temp.transfer_amt('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222'), 550000::bigint, 'Andi → Budi 550.000');
select is(pg_temp.transfer_amt('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333'), 150000::bigint, 'Andi → Cici 150.000');
select is(pg_temp.transfer_amt('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '44444444-4444-4444-4444-444444444444'), 150000::bigint, 'Andi → Dedi 150.000');
reset role; reset request.jwt.claims;

-- ============ REFUND + REVERSAL (tidak menghitung ganda) ============
insert into public.settlements (plan_id, from_member_id, to_member_id, created_by, amount, type, status, confirmed_by, confirmed_at, paid_at)
  values ('aaaaaaaa-0000-0000-0000-000000000001',
    (select id from public.plan_members where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and user_id='11111111-1111-1111-1111-111111111111'),
    (select id from public.plan_members where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and user_id='22222222-2222-2222-2222-222222222222'),
    '11111111-1111-1111-1111-111111111111', 200000, 'refund', 'paid', '22222222-2222-2222-2222-222222222222', now(), current_date);
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is(pg_temp.fund_of('aaaaaaaa-0000-0000-0000-000000000001'), 800000::bigint, 'kas fisik berkurang setelah refund 200.000');
select is(pg_temp.net_of('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111'), -650000::bigint, 'saldo Andi setelah refund = -650.000');
select is(pg_temp.net_of('aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222'), 350000::bigint, 'saldo Budi setelah refund = +350.000');
select is(pg_temp.sum_of('aaaaaaaa-0000-0000-0000-000000000001'), 0::bigint, 'Σ tetap 0 setelah refund');
reset role; reset request.jwt.claims;

-- Reversal refund membatalkan efeknya
insert into public.settlements (plan_id, from_member_id, to_member_id, created_by, amount, type, status, confirmed_by, confirmed_at, paid_at, reverses_id)
  values ('aaaaaaaa-0000-0000-0000-000000000001',
    (select id from public.plan_members where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and user_id='11111111-1111-1111-1111-111111111111'),
    (select id from public.plan_members where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and user_id='22222222-2222-2222-2222-222222222222'),
    '11111111-1111-1111-1111-111111111111', 200000, 'refund', 'paid', '22222222-2222-2222-2222-222222222222', now(), current_date,
    (select id from public.settlements where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and type='refund' and reverses_id is null));
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is(pg_temp.fund_of('aaaaaaaa-0000-0000-0000-000000000001'), 1000000::bigint, 'reversal memulihkan kas fisik');
select is(pg_temp.net_of('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111'), -850000::bigint, 'reversal memulihkan saldo Andi');
select is(pg_temp.sum_of('aaaaaaaa-0000-0000-0000-000000000001'), 0::bigint, 'Σ tetap 0 setelah reversal');
reset role; reset request.jwt.claims;

-- ============ PELUNASAN → SALDO NOL ============
insert into public.settlements (plan_id, from_member_id, to_member_id, created_by, amount, type, status, confirmed_by, confirmed_at, paid_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001',
    (select id from public.plan_members where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and user_id='11111111-1111-1111-1111-111111111111'),
    (select id from public.plan_members where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and user_id='22222222-2222-2222-2222-222222222222'),
    '11111111-1111-1111-1111-111111111111', 550000, 'settlement', 'paid', '22222222-2222-2222-2222-222222222222', now(), current_date);
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is(pg_temp.net_of('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111'), -300000::bigint, 'Andi membayar 550.000 → saldo -300.000');
select is(pg_temp.net_of('aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222'), 0::bigint, 'Budi menerima 550.000 → saldo 0');
reset role; reset request.jwt.claims;

insert into public.settlements (plan_id, from_member_id, to_member_id, created_by, amount, type, status, confirmed_by, confirmed_at, paid_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001',
    (select id from public.plan_members where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and user_id='11111111-1111-1111-1111-111111111111'),
    (select id from public.plan_members where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and user_id='33333333-3333-3333-3333-333333333333'),
    '11111111-1111-1111-1111-111111111111', 150000, 'settlement', 'paid', '33333333-3333-3333-3333-333333333333', now(), current_date),
  ('aaaaaaaa-0000-0000-0000-000000000001',
    (select id from public.plan_members where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and user_id='11111111-1111-1111-1111-111111111111'),
    (select id from public.plan_members where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and user_id='44444444-4444-4444-4444-444444444444'),
    '11111111-1111-1111-1111-111111111111', 150000, 'settlement', 'paid', '44444444-4444-4444-4444-444444444444', now(), current_date);
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is(pg_temp.net_of('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111'), 0::bigint, 'Andi lunas → 0');
select is(pg_temp.net_of('aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333'), 0::bigint, 'Cici lunas → 0');
select is(pg_temp.net_of('aaaaaaaa-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444'), 0::bigint, 'Dedi lunas → 0');
select is(pg_temp.sum_of('aaaaaaaa-0000-0000-0000-000000000001'), 0::bigint, 'Σ saldo = 0 setelah semua lunas');
select is((select (public.suggest_settlements('aaaaaaaa-0000-0000-0000-000000000001')->>'count')::integer), 0, 'tidak ada rekomendasi transfer setelah lunas');
reset role; reset request.jwt.claims;

-- ============ LEDGER APPEND-ONLY & SEPARATION OF DUTIES (sebagai postgres) ============
select throws_matching($$ update public.contributions set amount = 999
  where id = (select id from public.contributions where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and status='paid' limit 1) $$,
  'CONFIRMED_ROW_IMMUTABLE', 'kontribusi terkonfirmasi tidak dapat diubah');
select throws_matching($$ delete from public.contributions
  where id = (select id from public.contributions where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and status='paid' limit 1) $$,
  'CONFIRMED_ROW_IMMUTABLE', 'kontribusi terkonfirmasi tidak dapat dihapus');
select throws_matching($$ delete from public.expense_splits
  where id = (select id from public.expense_splits where expense_id=(select id from public.expenses where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and name='Pengeluaran Kas') limit 1) $$,
  'SPLITS_IMMUTABLE', 'tanggungan tidak dapat dihapus');
select throws_matching($$ insert into public.contributions (plan_id, member_id, created_by, amount, status, verified_by, verified_at)
  values ('aaaaaaaa-0000-0000-0000-000000000001',
    (select id from public.plan_members where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and user_id='11111111-1111-1111-1111-111111111111'),
    '11111111-1111-1111-1111-111111111111', 100000, 'paid', '11111111-1111-1111-1111-111111111111', now()) $$,
  'SELF_VERIFICATION', 'tidak boleh memverifikasi setoran sendiri');

-- Σ tanggungan wajib = nominal pengeluaran (paksa cek segera)
set constraints all immediate;
select throws_matching($$ insert into public.expenses (plan_id, name, amount, payer_type, created_by)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'Tanpa Split', 100000, 'fund', '11111111-1111-1111-1111-111111111111') $$,
  'SPLIT_SUM_MISMATCH', 'pengeluaran tanpa tanggungan ditolak (Σ ≠ nominal)');
set constraints all deferred;

-- Reversal harus atomik dan tidak boleh diterapkan dua kali ke transaksi yang sama.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select lives_ok($$ select public.reverse_transaction(
  'aaaaaaaa-0000-0000-0000-000000000001', 'contribution',
  (select id from public.contributions where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and member_id=(
    select id from public.plan_members where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and user_id='11111111-1111-1111-1111-111111111111'
  ) and reverses_id is null limit 1), 'Koreksi tes') $$,
  'reversal kontribusi terkonfirmasi berhasil');
select throws_matching($$ select public.reverse_transaction(
  'aaaaaaaa-0000-0000-0000-000000000001', 'contribution',
  (select id from public.contributions where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and member_id=(
    select id from public.plan_members where plan_id='aaaaaaaa-0000-0000-0000-000000000001' and user_id='11111111-1111-1111-1111-111111111111'
  ) and reverses_id is null limit 1), 'Koreksi ganda') $$,
  'ALREADY_REVERSED', 'transaksi yang sama tidak dapat dibalik dua kali');
reset role; reset request.jwt.claims;

select * from finish();
rollback;