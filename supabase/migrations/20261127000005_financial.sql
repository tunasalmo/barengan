-- Barengan — 05_financial: RPC transaksi keuangan (PRD v1.2 §8.6, §8.7)
-- record_contribution / verify_contribution / record_expense /
-- record_settlement / confirm_settlement.
-- Semua atomik (satu transaksi), idempotent, cek role, larangan verifikasi diri,
-- append-only (koreksi lewat reverses_id, bukan mengubah baris terkonfirmasi).

-- Catatan kontribusi (action mengirim p_note).
alter table public.contributions add column if not exists note text not null default '';

-- ============ KONTRIBUSI ============

drop function if exists public.record_contribution(uuid, uuid, bigint, date, text, text, uuid);
create or replace function public.record_contribution(
  p_plan_id uuid,
  p_member_id uuid,
  p_amount bigint,
  p_paid_at date default null,
  p_method text default null,
  p_note text default null,
  p_idempotency_key uuid default null,
  p_proof_path text default null
) returns uuid language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_existing uuid;
  v_plan public.plans;
  v_pm public.plan_members;
  v_id uuid;
  v_role text;
begin
  v_uid := public.require_verified_user();
  if p_idempotency_key is not null then
    select id into v_existing from public.contributions where idempotency_key = p_idempotency_key;
    if v_existing is not null then return v_existing; end if;
  end if;

  select * into v_plan from public.plans where id = p_plan_id;
  if v_plan.id is null then raise exception 'PLAN_NOT_FOUND'; end if;
  if v_plan.status in ('completed', 'cancelled') then raise exception 'PLAN_READ_ONLY'; end if;
  if not public.is_plan_member(p_plan_id) then raise exception 'FORBIDDEN'; end if;

  select * into v_pm from public.plan_members
    where id = p_member_id and plan_id = p_plan_id and status = 'active';
  if v_pm.id is null then raise exception 'NOT_A_MEMBER'; end if;

  -- Hanya owner/treasurer atau anggota itu sendiri yang boleh mencatat setoran.
  v_role := public.plan_role(p_plan_id);
  if v_role not in ('owner', 'treasurer') and v_pm.user_id <> v_uid then
    raise exception 'FORBIDDEN: hanya bendahara atau anggota terkait';
  end if;

  if p_amount is null or p_amount <= 0 then raise exception 'INVALID_AMOUNT'; end if;
  if p_method is not null and p_method not in ('cash', 'transfer', 'ewallet', 'qris', 'other') then
    raise exception 'INVALID_METHOD';
  end if;

  insert into public.contributions (
    plan_id, member_id, created_by, amount, paid_at, method, note, proof_path,
    status, self_confirmed, idempotency_key
  ) values (
    p_plan_id, p_member_id, v_uid, p_amount, coalesce(p_paid_at, current_date),
    p_method, coalesce(p_note, ''), p_proof_path, 'pending', (v_pm.user_id = v_uid), p_idempotency_key
  ) returning id into v_id;

  perform public.log_activity(p_plan_id, 'contribution_recorded', 'contribution', v_id, null,
    jsonb_build_object('member_id', p_member_id, 'amount', p_amount, 'method', p_method));
  perform public.notify_plan_members(p_plan_id, 'contribution_recorded',
    jsonb_build_object('plan_id', p_plan_id, 'contribution_id', v_id, 'amount', p_amount),
    '/plans/' || p_plan_id, v_uid);
  return v_id;
end;
$$;
revoke execute on function public.record_contribution(uuid, uuid, bigint, date, text, text, uuid, text) from public;
grant execute on function public.record_contribution(uuid, uuid, bigint, date, text, text, uuid, text) to authenticated;

create or replace function public.verify_contribution(
  p_contribution_id uuid,
  p_approve boolean,
  p_reason text default null
) returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_c public.contributions;
  v_role text;
begin
  v_uid := public.require_verified_user();
  select * into v_c from public.contributions where id = p_contribution_id;
  if v_c.id is null then raise exception 'CONTRIBUTION_NOT_FOUND'; end if;
  if v_c.status <> 'pending' then raise exception 'ALREADY_PROCESSED'; end if;

  v_role := public.plan_role(v_c.plan_id);
  if v_role not in ('owner', 'treasurer') then raise exception 'INSUFFICIENT_ROLE'; end if;
  -- Larangan verifikasi diri (PRD §8.6): pencatat tidak boleh memverifikasi.
  if v_c.created_by = v_uid then raise exception 'SELF_VERIFY'; end if;

  if p_approve then
    update public.contributions
      set status = 'paid', verified_by = v_uid, verified_at = now(), reject_reason = null
      where id = p_contribution_id;
  else
    if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
    update public.contributions
      set status = 'rejected', verified_by = v_uid, verified_at = now(), reject_reason = p_reason
      where id = p_contribution_id;
  end if;

  perform public.log_activity(v_c.plan_id,
    case when p_approve then 'contribution_verified' else 'contribution_rejected' end,
    'contribution', p_contribution_id,
    jsonb_build_object('status', v_c.status),
    jsonb_build_object('status', case when p_approve then 'paid' else 'rejected' end, 'reason', p_reason));
  perform public.notify_user(
    (select user_id from public.plan_members where id = v_c.member_id),
    case when p_approve then 'contribution_verified' else 'contribution_rejected' end,
    jsonb_build_object('plan_id', v_c.plan_id, 'contribution_id', p_contribution_id, 'amount', v_c.amount),
    '/plans/' || v_c.plan_id);
end;
$$;
revoke execute on function public.verify_contribution(uuid, boolean, text) from public;
grant execute on function public.verify_contribution(uuid, boolean, text) to authenticated;

-- ============ PENGELUARAN ============

drop function if exists public.record_expense(uuid, text, bigint, date, text, uuid, jsonb, text, uuid);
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
  p_receipt_path text default null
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
    payer_type, payer_member_id, receipt_path, idempotency_key
  ) values (
    p_plan_id, v_uid, trim(p_name), coalesce(p_note, ''), p_amount,
    coalesce(p_spent_at, current_date), p_payer_type::public.payer_type,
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
revoke execute on function public.record_expense(uuid, text, bigint, date, text, uuid, jsonb, text, uuid, text) from public;
grant execute on function public.record_expense(uuid, text, bigint, date, text, uuid, jsonb, text, uuid, text) to authenticated;

-- ============ SETTLEMENT / REFUND ============

drop function if exists public.record_settlement(uuid, uuid, uuid, bigint, text, date, uuid);
create or replace function public.record_settlement(
  p_plan_id uuid,
  p_from_member_id uuid,
  p_to_member_id uuid,
  p_amount bigint,
  p_type text default 'settlement',
  p_paid_at date default null,
  p_idempotency_key uuid default null,
  p_proof_path text default null
) returns uuid language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_existing uuid;
  v_plan public.plans;
  v_from public.plan_members;
  v_to public.plan_members;
  v_id uuid;
  v_role text;
begin
  v_uid := public.require_verified_user();
  if p_idempotency_key is not null then
    select id into v_existing from public.settlements where idempotency_key = p_idempotency_key;
    if v_existing is not null then return v_existing; end if;
  end if;

  select * into v_plan from public.plans where id = p_plan_id;
  if v_plan.id is null then raise exception 'PLAN_NOT_FOUND'; end if;
  if v_plan.status in ('completed', 'cancelled') then raise exception 'PLAN_READ_ONLY'; end if;
  if not public.is_plan_member(p_plan_id) then raise exception 'FORBIDDEN'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'INVALID_AMOUNT'; end if;
  if p_type not in ('settlement', 'refund') then raise exception 'INVALID_TYPE'; end if;
  if p_from_member_id = p_to_member_id then raise exception 'SAME_MEMBER'; end if;

  select * into v_from from public.plan_members
    where id = p_from_member_id and plan_id = p_plan_id and status = 'active';
  select * into v_to from public.plan_members
    where id = p_to_member_id and plan_id = p_plan_id and status = 'active';
  if v_from.id is null or v_to.id is null then raise exception 'NOT_A_MEMBER'; end if;

  -- Pihak yang membayar (atau owner/treasurer) yang mencatat transfer.
  v_role := public.plan_role(p_plan_id);
  if v_role not in ('owner', 'treasurer') and v_from.user_id <> v_uid then
    raise exception 'FORBIDDEN: hanya pihak pembayar atau bendahara';
  end if;

  insert into public.settlements (
    plan_id, from_member_id, to_member_id, amount, type, paid_at, proof_path, status, created_by, idempotency_key
  ) values (
    p_plan_id, p_from_member_id, p_to_member_id, p_amount, p_type::public.settlement_type,
    coalesce(p_paid_at, current_date), p_proof_path, 'pending', v_uid, p_idempotency_key
  ) returning id into v_id;

  perform public.log_activity(p_plan_id, 'settlement_recorded', 'settlement', v_id, null,
    jsonb_build_object('from', p_from_member_id, 'to', p_to_member_id, 'amount', p_amount, 'type', p_type));
  perform public.notify_user(v_to.user_id, 'settlement_recorded',
    jsonb_build_object('plan_id', p_plan_id, 'settlement_id', v_id, 'amount', p_amount),
    '/plans/' || p_plan_id);
  return v_id;
end;
$$;
revoke execute on function public.record_settlement(uuid, uuid, uuid, bigint, text, date, uuid, text) from public;
grant execute on function public.record_settlement(uuid, uuid, uuid, bigint, text, date, uuid, text) to authenticated;

create or replace function public.confirm_settlement(
  p_settlement_id uuid,
  p_confirm boolean,
  p_reason text default null
) returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_s public.settlements;
  v_to_user uuid;
  v_role text;
begin
  v_uid := public.require_verified_user();
  select * into v_s from public.settlements where id = p_settlement_id;
  if v_s.id is null then raise exception 'SETTLEMENT_NOT_FOUND'; end if;
  if v_s.status <> 'pending' then raise exception 'ALREADY_PROCESSED'; end if;

  select user_id into v_to_user from public.plan_members where id = v_s.to_member_id;
  v_role := public.plan_role(v_s.plan_id);
  -- Penerima yang mengonfirmasi, atau owner/treasurer.
  if v_to_user <> v_uid and v_role not in ('owner', 'treasurer') then
    raise exception 'INSUFFICIENT_ROLE';
  end if;
  -- Larangan konfirmasi diri: pencatat tidak boleh mengonfirmasi transfernya sendiri.
  if v_s.created_by = v_uid then raise exception 'SELF_CONFIRM'; end if;

  if p_confirm then
    update public.settlements
      set status = 'paid', confirmed_by = v_uid, confirmed_at = now(), reject_reason = null
      where id = p_settlement_id;
  else
    if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
    update public.settlements
      set status = 'rejected', confirmed_by = v_uid, confirmed_at = now(), reject_reason = p_reason
      where id = p_settlement_id;
  end if;

  perform public.log_activity(v_s.plan_id,
    case when p_confirm then 'settlement_confirmed' else 'settlement_rejected' end,
    'settlement', p_settlement_id,
    jsonb_build_object('status', v_s.status),
    jsonb_build_object('status', case when p_confirm then 'paid' else 'rejected' end, 'reason', p_reason));
  perform public.notify_user(
    (select user_id from public.plan_members where id = v_s.from_member_id),
    case when p_confirm then 'settlement_confirmed' else 'settlement_rejected' end,
    jsonb_build_object('plan_id', v_s.plan_id, 'settlement_id', p_settlement_id, 'amount', v_s.amount),
    '/plans/' || v_s.plan_id);
end;
$$;
revoke execute on function public.confirm_settlement(uuid, boolean, text) from public;
grant execute on function public.confirm_settlement(uuid, boolean, text) to authenticated;