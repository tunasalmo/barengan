-- Barengan — tes alur plan & undangan (PRD v1.2 §6, §8.9). Jalankan: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

create temp table _t (plan_id uuid, token text, token2 text, tmpl_id uuid, cat_id uuid, tmpl_plan uuid);
grant all on _t to authenticated;

-- ============ FIXTURE PENGGUNA ============
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role, created_at, updated_at) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local', now(), '{"full_name":"Andi"}', 'authenticated', 'authenticated', now(), now()),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local', now(), '{"full_name":"Budi"}', 'authenticated', 'authenticated', now(), now()),
  ('33333333-3333-3333-3333-333333333333', 'c@test.local', now(), '{"full_name":"Cici"}', 'authenticated', 'authenticated', now(), now()),
  ('55555555-5555-5555-5555-555555555555', 'e@test.local', now(), '{"full_name":"Eka"}',  'authenticated', 'authenticated', now(), now()),
  ('66666666-6666-6666-6666-666666666666', 'f@test.local', now(), '{"full_name":"Fani"}', 'authenticated', 'authenticated', now(), now()),
  ('77777777-7777-7777-7777-777777777777', 'g@test.local', null,  '{"full_name":"Gita"}', 'authenticated', 'authenticated', now(), now());

-- ============ BUAT PLAN CUSTOM (Andi) ============
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
insert into _t (plan_id)
select public.create_custom_plan(
  p_name => 'Liburan Uji',
  p_budget_items => '[{"name":"Tiket","est_amount":2000000},{"name":"Hotel","est_amount":1500000},{"name":"Makan","est_amount":1000000},{"name":"Wisata","est_amount":1000000},{"name":"Cadangan","est_amount":500000}]',
  p_idempotency_key => 'cccccccc-0000-0000-0000-000000000001');
reset role; reset request.jwt.claims;

select is((select target_budget from public.plans where id = (select plan_id from _t)), 6000000::bigint,
  'target budget = Σ item (6.000.000)');
select is((select count(*) from public.plan_budgets where plan_id = (select plan_id from _t)), 5::bigint,
  '5 item budget tersalin');
select is((select target_amount from public.plan_members where plan_id = (select plan_id from _t) and user_id = '11111111-1111-1111-1111-111111111111'), 6000000::bigint,
  'owner satu-satunya menanggung penuh saat dibuat');

-- Idempotency: key sama → plan sama, tidak duplikat
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select public.create_custom_plan(p_name => 'Liburan Uji', p_idempotency_key => 'cccccccc-0000-0000-0000-000000000001')),
  (select plan_id from _t), 'idempotency key mengembalikan plan yang sama');
reset role; reset request.jwt.claims;
select is((select count(*) from public.plans where idempotency_key = 'cccccccc-0000-0000-0000-000000000001'), 1::bigint,
  'tidak ada plan duplikat untuk key yang sama');

-- ============ UNDANGAN & GABUNG ============
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
update _t set token = public.create_invitation(p_plan_id => (select plan_id from _t));
reset role; reset request.jwt.claims;
select is((select char_length(token) from _t), 64, 'token undangan 256-bit (64 hex)');

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select public.join_via_invitation((select token from _t)) ->> 'kind'), 'plan', 'Budi bergabung lewat undangan');
reset role; reset request.jwt.claims;
select is((select target_amount from public.plan_members where plan_id = (select plan_id from _t) and user_id = '11111111-1111-1111-1111-111111111111'), 3000000::bigint,
  'Equal Split 2 anggota → 3.000.000 masing-masing');

set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select public.join_via_invitation((select token from _t));
reset role; reset request.jwt.claims;
select is((select target_amount from public.plan_members where plan_id = (select plan_id from _t) and user_id = '22222222-2222-2222-2222-222222222222'), 2000000::bigint,
  'Equal Split 3 anggota → 2.000.000 masing-masing');

-- max_uses = 1
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
update _t set token2 = public.create_invitation(p_plan_id => (select plan_id from _t), p_max_uses => 1);
reset role; reset request.jwt.claims;
set local role authenticated;
set local request.jwt.claims = '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';
select public.join_via_invitation((select token2 from _t));
reset role; reset request.jwt.claims;
set local role authenticated;
set local request.jwt.claims = '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';
select throws_matching($$ select public.join_via_invitation((select token2 from _t)) $$,
  'INVITATION_FULL', 'undangan max_uses=1 menolak pemakai kedua');
reset role; reset request.jwt.claims;

-- undangan kedaluwarsa
insert into public.invitations (plan_id, token_hash, expires_at, created_by)
  values ((select plan_id from _t), encode(extensions.digest('expiredtoken', 'sha256'), 'hex'),
    now() - interval '1 day', '11111111-1111-1111-1111-111111111111');
set local role authenticated;
set local request.jwt.claims = '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';
select throws_matching($$ select public.join_via_invitation('expiredtoken') $$,
  'INVITATION_INVALID', 'undangan kedaluwarsa ditolak');
reset role; reset request.jwt.claims;

-- ============ UBAH BUDGET ============
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select public.replace_budget_items(
  p_plan_id => (select plan_id from _t),
  p_items => '[{"name":"Tiket","est_amount":3000000},{"name":"Hotel","est_amount":2500000},{"name":"Makan","est_amount":1500000},{"name":"Wisata","est_amount":1500000},{"name":"Cadangan","est_amount":500000}]',
  p_reason => 'harga naik');
reset role; reset request.jwt.claims;
select is((select target_budget from public.plans where id = (select plan_id from _t)), 9000000::bigint,
  'budget diperbarui menjadi 9.000.000');
select is((select target_amount from public.plan_members where plan_id = (select plan_id from _t) and user_id = '33333333-3333-3333-3333-333333333333'), 3000000::bigint,
  'Equal Split 3 anggota → 3.000.000 setelah budget berubah');
select ok(exists(select 1 from public.activity_logs where plan_id = (select plan_id from _t) and action = 'budget_updated'),
  'activity log budget_updated tercatat');
select ok(exists(select 1 from public.notifications where type = 'budget_changed' and user_id = '22222222-2222-2222-2222-222222222222'),
  'anggota diberi notifikasi perubahan budget');

-- ============ TARGET CUSTOM ============
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select public.set_contribution_targets(p_plan_id => (select plan_id from _t), p_method => 'custom',
  p_custom => '{"11111111-1111-1111-1111-111111111111":4000000,"22222222-2222-2222-2222-222222222222":3000000,"33333333-3333-3333-3333-333333333333":2000000}');
reset role; reset request.jwt.claims;
select is((select target_amount from public.plan_members where plan_id = (select plan_id from _t) and user_id = '11111111-1111-1111-1111-111111111111'), 4000000::bigint,
  'target custom Andi 4.000.000');
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_matching($$ select public.set_contribution_targets(p_plan_id => (select plan_id from _t), p_method => 'custom',
  p_custom => '{"11111111-1111-1111-1111-111111111111":1,"22222222-2222-2222-2222-222222222222":1,"33333333-3333-3333-3333-333333333333":1}') $$,
  'CUSTOM_SUM_MISMATCH', 'Σ target custom ≠ budget ditolak');

select public.set_contribution_targets(p_plan_id => (select plan_id from _t), p_method => 'percentage',
  p_custom => '{"11111111-1111-1111-1111-111111111111":33.33,"22222222-2222-2222-2222-222222222222":33.33,"33333333-3333-3333-3333-333333333333":33.34}');
reset role; reset request.jwt.claims;
select is((select split_method::text from public.plans where id = (select plan_id from _t)), 'percentage',
  'metode persentase tersimpan');
select is((select sum(percentage) from public.plan_members where plan_id = (select plan_id from _t) and status = 'active'), 100.00::numeric,
  'total persentase anggota tepat 100%');
select is((select sum(target_amount) from public.plan_members where plan_id = (select plan_id from _t) and status = 'active'), 9000000::numeric,
  'target hasil pembagian persentase sama dengan budget');
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_matching($$ select public.set_contribution_targets(p_plan_id => (select plan_id from _t), p_method => 'percentage',
  p_custom => '{"11111111-1111-1111-1111-111111111111":33,"22222222-2222-2222-2222-222222222222":33,"33333333-3333-3333-3333-333333333333":33}') $$,
  'PERCENTAGE_SUM_MISMATCH', 'total persentase selain 100% ditolak');
reset role; reset request.jwt.claims;
insert into public.categories (name, type) values ('Kategori Edit Plan', 'plan');
update _t set cat_id = (select id from public.categories where name = 'Kategori Edit Plan' and type = 'plan');
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select public.update_plan(
  p_plan_id => (select plan_id from _t),
  p_name => 'Liburan Uji Diperbarui',
  p_description => 'Deskripsi diperbarui',
  p_category_id => (select cat_id from _t),
  p_start_date => '2026-12-10',
  p_target_date => '2026-12-12');
reset role; reset request.jwt.claims;
select is((select name from public.plans where id = (select plan_id from _t)), 'Liburan Uji Diperbarui',
  'nama plan dapat diperbarui');
select is((select category_id from public.plans where id = (select plan_id from _t)), (select cat_id from _t),
  'kategori plan dapat diperbarui');
select is((select target_date from public.plans where id = (select plan_id from _t)), '2026-12-12'::date,
  'tanggal target dapat diperbarui');

-- ============ STATUS PLAN ============
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select public.change_plan_status((select plan_id from _t), 'collecting');
select public.change_plan_status((select plan_id from _t), 'planning');
select public.change_plan_status((select plan_id from _t), 'collecting');
select public.change_plan_status((select plan_id from _t), 'in_progress');
select public.change_plan_status((select plan_id from _t), 'completed');
select throws_matching($$ select public.change_plan_status((select plan_id from _t), 'cancelled', 'coba') $$,
  'INVALID_TRANSITION', 'completed → cancelled ditolak');
reset role; reset request.jwt.claims;
select is((select status::text from public.plans where id = (select plan_id from _t)), 'completed', 'plan selesai');
select ok(exists(select 1 from public.plan_status_history where plan_id = (select plan_id from _t)), 'riwayat status tercatat');

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select throws_matching($$ select public.change_plan_status((select plan_id from _t), 'in_progress') $$,
  'FORBIDDEN', 'non-owner tidak dapat mengubah status');
reset role; reset request.jwt.claims;

-- ============ KELUAR / OWNER ============
-- plan completed → leave tetap boleh jika saldo 0; pakai plan baru agar status aktif
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_matching($$ select public.leave_plan((select plan_id from _t)) $$,
  'OWNER_MUST_TRANSFER', 'owner tidak bisa keluar sebelum transfer ownership');
reset role; reset request.jwt.claims;

-- ============ PENGGUNA BELUM VERIFIKASI EMAIL ============
set local role authenticated;
set local request.jwt.claims = '{"sub":"77777777-7777-7777-7777-777777777777","role":"authenticated"}';
select throws_matching($$ select public.create_custom_plan(p_name => 'Coba') $$,
  'EMAIL_NOT_VERIFIED', 'pengguna belum verifikasi email ditolak');
reset role; reset request.jwt.claims;

-- ============ PLAN DARI TEMPLATE ============
insert into public.categories (name, type) values ('Uji Kategori', 'both');
update _t set cat_id = (select id from public.categories where name = 'Uji Kategori' and type = 'both');
insert into public.plan_templates (category_id, name, est_members, est_budget_min, est_budget_max)
  values ((select cat_id from _t), 'Template Uji', 4, 1000000, 2000000);
update _t set tmpl_id = (select id from public.plan_templates where name = 'Template Uji');
insert into public.plan_template_items (template_id, name, est_amount, sort_order) values
  ((select tmpl_id from _t), 'Item A', 700000, 0),
  ((select tmpl_id from _t), 'Item B', 300000, 1);
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
insert into _t (tmpl_plan)
select public.create_plan_from_template(p_template_id => (select tmpl_id from _t), p_name => 'Dari Template');
reset role; reset request.jwt.claims;
select is((select target_budget from public.plans where id = (select tmpl_plan from _t)), 1000000::bigint,
  'plan template menyalin Σ item (1.000.000)');
select is((select count(*) from public.plan_budgets where plan_id = (select tmpl_plan from _t)), 2::bigint,
  'item template tersalin sebagai snapshot');
select is((select template_id from public.plans where id = (select tmpl_plan from _t)), (select tmpl_id from _t),
  'plan menyimpan referensi template asal');

select * from finish();
rollback;