-- Barengan — 09_roadmap_fase1.sql
-- Fitur Roadmap Fase 1 + sebagian Fase 3:
--   A. Kode undangan 8 digit (rotate_join_code, join_via_code)
--   B. Reverse/koreksi transaksi terkonfirmasi (reverse_transaction)
--   C. Kategori pengeluaran + catatan (record_expense v2)
-- Idempoten: create or replace / add column if not exists / on conflict do nothing.
-- Jalankan di SQL Editor Supabase SETELAH migrasi 01–08.

-- ============================================================
-- A. KODE UNDANGAN 8 DIGIT
-- ============================================================
alter table public.plans add column if not exists join_code text;
alter table public.plans add column if not exists join_code_expires_at timestamptz;

create unique index if not exists plans_join_code_key
  on public.plans (join_code) where join_code is not null;

create or replace function public.generate_join_code()
returns text language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_code text;
  i integer := 0;
begin
  loop
    i := i + 1;
    v_code := lpad((floor(random() * 100000000))::bigint::text, 8, '0');
    exit when not exists (select 1 from public.plans p where p.join_code = v_code);
    if i >= 50 then raise exception 'JOIN_CODE_GENERATION_FAILED'; end if;
  end loop;
  return v_code;
end;
$$;
revoke execute on function public.generate_join_code() from public;

create or replace function public.rotate_join_code(p_plan_id uuid)
returns jsonb language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_plan public.plans;
  v_code text;
  v_expires timestamptz;
begin
  v_uid := public.require_verified_user();
  select * into v_plan from public.plans where id = p_plan_id;
  if v_plan.id is null then raise exception 'PLAN_NOT_FOUND'; end if;
  if public.plan_role(p_plan_id) not in ('owner', 'treasurer') then raise exception 'FORBIDDEN'; end if;
  if v_plan.status in ('completed', 'cancelled') then raise exception 'PLAN_READ_ONLY'; end if;

  v_code := public.generate_join_code();
  v_expires := now() + interval '7 days';
  update public.plans
    set join_code = v_code, join_code_expires_at = v_expires
    where id = p_plan_id;

  perform public.log_activity(p_plan_id, 'join_code_rotated', 'plan', p_plan_id, null,
    jsonb_build_object('expires_at', v_expires));
  return jsonb_build_object('code', v_code, 'expires_at', v_expires);
end;
$$;
revoke execute on function public.rotate_join_code(uuid) from public;
grant execute on function public.rotate_join_code(uuid) to authenticated;

create or replace function public.join_via_code(p_code text)
returns jsonb language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_clean text;
  v_plan public.plans;
  v_existing public.plan_members;
  v_active integer;
  v_new_target bigint;
begin
  v_uid := public.require_verified_user();
  v_clean := regexp_replace(coalesce(p_code, ''), '\D', '', 'g');
  if char_length(v_clean) <> 8 then raise exception 'JOIN_CODE_INVALID: kode harus 8 digit'; end if;

  select * into v_plan from public.plans
    where join_code = v_clean
      and join_code_expires_at is not null and join_code_expires_at > now()
    for update;
  if v_plan.id is null then
    raise exception 'JOIN_CODE_INVALID: kode salah atau kedaluwarsa';
  end if;
  if v_plan.status not in ('planning', 'collecting', 'in_progress') then
    raise exception 'PLAN_CLOSED: plan sudah selesai atau dibatalkan';
  end if;

  select * into v_existing from public.plan_members
    where plan_id = v_plan.id and user_id = v_uid;
  if v_existing.id is not null and v_existing.status = 'active' then
    return jsonb_build_object('kind', 'plan', 'id', v_plan.id, 'name', v_plan.name, 'already', true);
  end if;

  select count(*) into v_active from public.plan_members
    where plan_id = v_plan.id and status = 'active';
  if v_plan.max_members is not null and v_active >= v_plan.max_members then
    raise exception 'PLAN_FULL: plan mencapai batas maksimum anggota';
  end if;

  if v_existing.id is not null then
    update public.plan_members
      set status = 'active', left_at = null, joined_at = now(), role = 'member'
      where id = v_existing.id;
  else
    insert into public.plan_members (plan_id, user_id, role) values (v_plan.id, v_uid, 'member')
    returning * into v_existing;
  end if;

  if v_plan.split_method = 'equal' then
    perform public.recompute_equal_targets(v_plan.id);
    select pm.target_amount into v_new_target from public.plan_members pm
      where pm.plan_id = v_plan.id and pm.user_id = v_uid;
    perform public.notify_user(v_plan.owner_id, 'member_joined',
      jsonb_build_object('plan_id', v_plan.id, 'plan_name', v_plan.name,
        'new_member', v_uid, 'new_target_per_member', v_new_target,
        'note', 'Target kontribusi Equal Split dihitung ulang'),
      '/plans/' || v_plan.id);
  end if;

  perform public.log_activity(v_plan.id, 'member_joined', 'plan_member', v_existing.id, null,
    jsonb_build_object('user_id', v_uid, 'via', 'code'));
  return jsonb_build_object('kind', 'plan', 'id', v_plan.id, 'name', v_plan.name, 'already', false);
end;
$$;
revoke execute on function public.join_via_code(text) from public;
grant execute on function public.join_via_code(text) to authenticated;

-- ============================================================
-- B. REVERSAL TRANSAKSI TERKONFIRMASI
-- Baris pembalik ber-reverses_id; compute_balances menghitungnya negatif.
-- ============================================================
create or replace function public.reverse_transaction(
  p_plan_id uuid,
  p_kind text,
  p_id uuid,
  p_reason text
) returns uuid language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_plan public.plans;
  v_c public.contributions;
  v_e public.expenses;
  v_s public.settlements;
  v_split record;
  v_new uuid;
begin
  v_uid := public.require_verified_user();
  if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  select * into v_plan from public.plans where id = p_plan_id;
  if v_plan.id is null then raise exception 'PLAN_NOT_FOUND'; end if;
  if v_plan.status in ('completed', 'cancelled') then raise exception 'PLAN_READ_ONLY'; end if;
  if public.plan_role(p_plan_id) not in ('owner', 'treasurer') then raise exception 'INSUFFICIENT_ROLE'; end if;

  if p_kind = 'contribution' then
    select * into v_c from public.contributions where id = p_id and plan_id = p_plan_id for update;
    if v_c.id is null then raise exception 'TRANSACTION_NOT_FOUND'; end if;
    if v_c.reverses_id is not null then raise exception 'ALREADY_REVERSAL'; end if;
    if exists (select 1 from public.contributions where reverses_id = v_c.id) then raise exception 'ALREADY_REVERSED'; end if;
    if v_c.status <> 'paid' then raise exception 'NOT_CONFIRMED'; end if;
    insert into public.contributions (
      plan_id, member_id, created_by, amount, paid_at, method, status,
      verified_by, verified_at, self_confirmed, reverses_id
    ) values (
      p_plan_id, v_c.member_id, v_uid, v_c.amount, v_c.paid_at, 'reversal', 'paid',
      v_uid, now(), true, v_c.id
    ) returning id into v_new;

  elsif p_kind = 'expense' then
    select * into v_e from public.expenses where id = p_id and plan_id = p_plan_id for update;
    if v_e.id is null or v_e.deleted_at is not null then raise exception 'TRANSACTION_NOT_FOUND'; end if;
    if v_e.reverses_id is not null then raise exception 'ALREADY_REVERSAL'; end if;
    if exists (select 1 from public.expenses where reverses_id = v_e.id) then raise exception 'ALREADY_REVERSED'; end if;
    insert into public.expenses (
      plan_id, created_by, name, description, amount, spent_at,
      payer_type, payer_member_id, reverses_id
    ) values (
      p_plan_id, v_uid, left('Pembatalan: ' || v_e.name, 160), coalesce(p_reason, ''),
      v_e.amount, coalesce(v_e.spent_at, current_date), v_e.payer_type, v_e.payer_member_id, v_e.id
    ) returning id into v_new;
    for v_split in select member_id, amount from public.expense_splits where expense_id = v_e.id loop
      insert into public.expense_splits (expense_id, member_id, amount)
      values (v_new, v_split.member_id, v_split.amount);
    end loop;

  elsif p_kind = 'settlement' then
    select * into v_s from public.settlements where id = p_id and plan_id = p_plan_id for update;
    if v_s.id is null then raise exception 'TRANSACTION_NOT_FOUND'; end if;
    if v_s.reverses_id is not null then raise exception 'ALREADY_REVERSAL'; end if;
    if exists (select 1 from public.settlements where reverses_id = v_s.id) then raise exception 'ALREADY_REVERSED'; end if;
    if v_s.status <> 'paid' then raise exception 'NOT_CONFIRMED'; end if;
    insert into public.settlements (
      plan_id, from_member_id, to_member_id, created_by, amount, type, status,
      paid_at, confirmed_by, confirmed_at, reverses_id
    ) values (
      p_plan_id, v_s.from_member_id, v_s.to_member_id, v_uid, v_s.amount, v_s.type, 'paid',
      v_s.paid_at, v_uid, now(), v_s.id
    ) returning id into v_new;

  else
    raise exception 'INVALID_KIND';
  end if;

  perform public.log_activity(p_plan_id, p_kind || '_reversed', p_kind, v_new,
    jsonb_build_object('reverses_id', p_id),
    jsonb_build_object('reason', p_reason));
  perform public.notify_plan_members(p_plan_id, 'transaction_reversed',
    jsonb_build_object('plan_id', p_plan_id, 'kind', p_kind, 'transaction_id', p_id, 'reason', p_reason),
    '/plans/' || p_plan_id, v_uid);
  return v_new;
end;
$$;
revoke execute on function public.reverse_transaction(uuid, text, uuid, text) from public;
grant execute on function public.reverse_transaction(uuid, text, uuid, text) to authenticated;

-- ============================================================
-- C. KATEGORI & CATATAN PENGELUARAN
-- ============================================================
insert into public.categories (name, type) values
  ('Konsumsi', 'expense'),
  ('Transportasi', 'expense'),
  ('Akomodasi', 'expense'),
  ('Sewa & Venue', 'expense'),
  ('Perlengkapan', 'expense'),
  ('Hiburan', 'expense'),
  ('Lainnya', 'expense')
on conflict (name, type) do nothing;

drop function if exists public.record_expense(uuid, text, bigint, date, text, uuid, jsonb, text, uuid, text);

create or replace function public.record_expense(
  p_plan_id uuid,
  p_name text,
  p_amount bigint,
  p_spent_at date default null,
  p_payer_type text default 'fund',
  p_payer_member_id uuid default null,
  p_splits jsonb default null,
  p_note text default null,
  p_idempotency_key uuid default null,
  p_receipt_path text default null,
  p_category_id uuid default null
) returns uuid language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_existing uuid;
  v_plan public.plans;
  v_id uuid;
  v_role text;
  v_split jsonb;
  v_sum bigint := 0;
  v_member uuid;
  v_amt bigint;
  v_ids uuid[];
  v_n integer;
  v_base bigint;
  v_rem bigint;
  k integer;
begin
  v_uid := public.require_verified_user();
  if p_idempotency_key is not null then
    select id into v_existing from public.expenses where idempotency_key = p_idempotency_key;
    if v_existing is not null then return v_existing; end if;
  end if;

  select * into v_plan from public.plans where id = p_plan_id;
  if v_plan.id is null then raise exception 'PLAN_NOT_FOUND'; end if;
  if v_plan.status not in ('collecting', 'in_progress') then raise exception 'PLAN_NOT_ACTIVE'; end if;
  if not public.is_plan_member(p_plan_id) then raise exception 'FORBIDDEN'; end if;
  if coalesce(trim(p_name), '') = '' or char_length(p_name) > 160 then raise exception 'INVALID_NAME'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'INVALID_AMOUNT'; end if;
  if p_payer_type not in ('fund', 'member') then raise exception 'INVALID_PAYER_TYPE'; end if;
  if p_category_id is not null and not exists (
    select 1 from public.categories where id = p_category_id and is_active
  ) then
    raise exception 'INVALID_CATEGORY';
  end if;

  v_role := public.plan_role(p_plan_id);
  if p_payer_type = 'fund' then
    if not v_plan.uses_cash_fund then raise exception 'NO_CASH_FUND'; end if;
    if v_role not in ('owner', 'treasurer') then raise exception 'INSUFFICIENT_ROLE'; end if;
  else
    if p_payer_member_id is null then raise exception 'PAYER_REQUIRED'; end if;
    if not exists (select 1 from public.plan_members
                   where id = p_payer_member_id and plan_id = p_plan_id and status = 'active') then
      raise exception 'NOT_A_MEMBER';
    end if;
  end if;

  insert into public.expenses (
    plan_id, created_by, name, description, amount, spent_at,
    category_id, payer_type, payer_member_id, receipt_path, idempotency_key
  ) values (
    p_plan_id, v_uid, trim(p_name), coalesce(p_note, ''), p_amount,
    coalesce(p_spent_at, current_date), p_category_id, p_payer_type::public.payer_type,
    case when p_payer_type = 'member' then p_payer_member_id else null end,
    p_receipt_path, p_idempotency_key
  ) returning id into v_id;

  -- Split: jika null → Equal Split anggota aktif (sisa Rp1 berurutan user_id).
  if p_splits is null or jsonb_typeof(p_splits) <> 'array' or jsonb_array_length(p_splits) = 0 then
    select array_agg(pm.id order by pm.user_id) into v_ids
      from public.plan_members pm where pm.plan_id = p_plan_id and pm.status = 'active';
    v_n := coalesce(array_length(v_ids, 1), 0);
    if v_n = 0 then raise exception 'NO_ACTIVE_MEMBERS'; end if;
    v_base := p_amount / v_n;
    v_rem := p_amount % v_n;
    for k in 1..v_n loop
      insert into public.expense_splits (expense_id, member_id, amount)
      values (v_id, v_ids[k], v_base + (case when k <= v_rem then 1 else 0 end));
    end loop;
  else
    for v_split in select * from jsonb_array_elements(p_splits) loop
      v_member := (v_split ->> 'member_id')::uuid;
      v_amt := (v_split ->> 'amount')::bigint;
      if v_amt is null or v_amt < 0 then raise exception 'INVALID_SPLIT'; end if;
      if not exists (select 1 from public.plan_members
                     where id = v_member and plan_id = p_plan_id and status = 'active') then
        raise exception 'SPLIT_MEMBER_INVALID';
      end if;
      v_sum := v_sum + v_amt;
      insert into public.expense_splits (expense_id, member_id, amount) values (v_id, v_member, v_amt);
    end loop;
    if v_sum <> p_amount then raise exception 'SPLIT_SUM_MISMATCH'; end if;
  end if;

  perform public.log_activity(p_plan_id, 'expense_recorded', 'expense', v_id, null,
    jsonb_build_object('name', trim(p_name), 'amount', p_amount, 'payer_type', p_payer_type));
  perform public.notify_plan_members(p_plan_id, 'expense_recorded',
    jsonb_build_object('plan_id', p_plan_id, 'expense_id', v_id, 'amount', p_amount),
    '/plans/' || p_plan_id, v_uid);
  return v_id;
end;
$$;
revoke execute on function public.record_expense(uuid, text, bigint, date, text, uuid, jsonb, text, uuid, text, uuid) from public;
grant execute on function public.record_expense(uuid, text, bigint, date, text, uuid, jsonb, text, uuid, text, uuid) to authenticated;
