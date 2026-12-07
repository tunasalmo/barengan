-- Add category, note, and plan-budget linkage validation to expense recording.
drop function if exists public.record_expense(
  uuid, text, bigint, date, text, uuid, jsonb, text, uuid, text, uuid
);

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
  p_category_id uuid default null,
  p_budget_item_id uuid default null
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
  if p_note is not null and char_length(p_note) > 500 then raise exception 'NOTE_TOO_LONG'; end if;
  if p_payer_type not in ('fund', 'member') then raise exception 'INVALID_PAYER_TYPE'; end if;
  if p_category_id is not null and not exists (
    select 1 from public.categories
    where id = p_category_id and is_active and type in ('expense', 'both')
  ) then
    raise exception 'INVALID_CATEGORY';
  end if;
  if p_budget_item_id is not null and not exists (
    select 1 from public.plan_budgets
    where id = p_budget_item_id and plan_id = p_plan_id
  ) then
    raise exception 'INVALID_BUDGET_ITEM';
  end if;

  v_role := public.plan_role(p_plan_id);
  if p_payer_type = 'fund' then
    if not v_plan.uses_cash_fund then raise exception 'NO_CASH_FUND'; end if;
    if v_role not in ('owner', 'treasurer') then raise exception 'INSUFFICIENT_ROLE'; end if;
  else
    if p_payer_member_id is null then raise exception 'PAYER_REQUIRED'; end if;
    if not exists (
      select 1 from public.plan_members
      where id = p_payer_member_id and plan_id = p_plan_id and status = 'active'
    ) then
      raise exception 'NOT_A_MEMBER';
    end if;
  end if;

  insert into public.expenses (
    plan_id, created_by, name, description, amount, spent_at,
    category_id, budget_item_id, payer_type, payer_member_id, receipt_path, idempotency_key
  ) values (
    p_plan_id, v_uid, trim(p_name), coalesce(p_note, ''), p_amount,
    coalesce(p_spent_at, current_date), p_category_id, p_budget_item_id,
    p_payer_type::public.payer_type,
    case when p_payer_type = 'member' then p_payer_member_id else null end,
    p_receipt_path, p_idempotency_key
  ) returning id into v_id;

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
      if not exists (
        select 1 from public.plan_members
        where id = v_member and plan_id = p_plan_id and status = 'active'
      ) then
        raise exception 'SPLIT_MEMBER_INVALID';
      end if;
      v_sum := v_sum + v_amt;
      insert into public.expense_splits (expense_id, member_id, amount)
      values (v_id, v_member, v_amt);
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

revoke execute on function public.record_expense(
  uuid, text, bigint, date, text, uuid, jsonb, text, uuid, text, uuid, uuid
) from public;
grant execute on function public.record_expense(
  uuid, text, bigint, date, text, uuid, jsonb, text, uuid, text, uuid, uuid
) to authenticated;
