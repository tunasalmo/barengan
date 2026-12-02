-- Phase 1: editable plan metadata and persisted percentage targets.

alter table public.plan_members
  add column percentage numeric(5, 2)
  check (percentage is null or percentage between 0 and 100);

drop function public.update_plan(uuid, text, text, date, date, integer, boolean);

create function public.update_plan(
  p_plan_id uuid,
  p_name text default null,
  p_description text default null,
  p_start_date date default null,
  p_target_date date default null,
  p_max_members integer default null,
  p_treasurer_can_edit_budget boolean default null,
  p_category_id uuid default null,
  p_clear_category boolean default false,
  p_clear_start_date boolean default false,
  p_clear_target_date boolean default false
) returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_old public.plans;
  v_name text;
  v_description text;
  v_category_id uuid;
  v_start_date date;
  v_target_date date;
begin
  v_uid := public.require_verified_user();
  select * into v_old from public.plans where id = p_plan_id;
  if v_old.id is null then raise exception 'PLAN_NOT_FOUND'; end if;
  if not public.is_plan_owner(p_plan_id) then raise exception 'FORBIDDEN'; end if;
  if v_old.status in ('completed', 'cancelled') then raise exception 'PLAN_READ_ONLY'; end if;
  if p_name is not null and (coalesce(trim(p_name), '') = '' or char_length(p_name) > 120) then
    raise exception 'INVALID_NAME';
  end if;
  if p_clear_category then
    v_category_id := null;
  elsif p_category_id is not null then
    if p_category_id is distinct from v_old.category_id and not exists (
      select 1 from public.categories
      where id = p_category_id and is_active and type in ('plan', 'both')
    ) then
      raise exception 'INVALID_CATEGORY';
    end if;
    v_category_id := p_category_id;
  else
    v_category_id := v_old.category_id;
  end if;

  v_name := coalesce(trim(p_name), v_old.name);
  v_description := coalesce(p_description, v_old.description);
  v_start_date := case when p_clear_start_date then null else coalesce(p_start_date, v_old.start_date) end;
  v_target_date := case when p_clear_target_date then null else coalesce(p_target_date, v_old.target_date) end;
  if v_target_date is not null and v_start_date is not null and v_target_date < v_start_date then
    raise exception 'INVALID_DATES';
  end if;
  if p_max_members is not null and p_max_members <= 0 then raise exception 'INVALID_MAX_MEMBERS'; end if;

  update public.plans set
    name = v_name,
    description = v_description,
    category_id = v_category_id,
    start_date = v_start_date,
    target_date = v_target_date,
    max_members = coalesce(p_max_members, max_members),
    treasurer_can_edit_budget = coalesce(p_treasurer_can_edit_budget, treasurer_can_edit_budget)
  where id = p_plan_id;

  perform public.log_activity(p_plan_id, 'plan_updated', 'plan', p_plan_id,
    jsonb_build_object('name', v_old.name, 'description', v_old.description,
      'category_id', v_old.category_id, 'start_date', v_old.start_date, 'target_date', v_old.target_date,
      'max_members', v_old.max_members),
    jsonb_build_object('name', v_name, 'description', v_description,
      'category_id', v_category_id, 'start_date', v_start_date, 'target_date', v_target_date,
      'max_members', coalesce(p_max_members, v_old.max_members)));
  perform public.notify_plan_members(p_plan_id, 'plan_updated',
    jsonb_build_object('plan_id', p_plan_id, 'plan_name', v_name),
    '/plans/' || p_plan_id, v_uid);
end;
$$;
revoke execute on function public.update_plan(uuid, text, text, date, date, integer, boolean, uuid, boolean, boolean, boolean) from public;
grant execute on function public.update_plan(uuid, text, text, date, date, integer, boolean, uuid, boolean, boolean, boolean) to authenticated;

create or replace function public.set_contribution_targets(
  p_plan_id uuid,
  p_method text,
  p_custom jsonb default null
) returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_plan public.plans;
  v_sum numeric;
  v_active integer;
  v_mapped integer;
begin
  v_uid := public.require_verified_user();
  select * into v_plan from public.plans where id = p_plan_id;
  if v_plan.id is null then raise exception 'PLAN_NOT_FOUND'; end if;
  if not public.is_plan_owner(p_plan_id) then raise exception 'FORBIDDEN'; end if;
  if v_plan.status in ('completed', 'cancelled') then raise exception 'PLAN_READ_ONLY'; end if;
  if p_method not in ('equal', 'custom', 'percentage') then
    raise exception 'SPLIT_METHOD_NOT_AVAILABLE';
  end if;

  if p_method = 'equal' then
    update public.plan_members set percentage = null
      where plan_id = p_plan_id and status = 'active';
    update public.plans set split_method = 'equal' where id = p_plan_id;
    perform public.recompute_equal_targets(p_plan_id);
  else
    if p_custom is null or jsonb_typeof(p_custom) <> 'object' then
      raise exception 'CUSTOM_TARGETS_REQUIRED';
    end if;
    select count(*) into v_active from public.plan_members
      where plan_id = p_plan_id and status = 'active';
    select count(*) into v_mapped from public.plan_members pm
      where pm.plan_id = p_plan_id and pm.status = 'active'
        and p_custom ? pm.user_id::text;
    if v_mapped <> v_active or jsonb_object_length(p_custom) <> v_active then
      raise exception 'CUSTOM_TARGETS_INCOMPLETE: semua anggota aktif harus punya target';
    end if;

    if p_method = 'custom' then
      if exists (select 1 from jsonb_each_text(p_custom) e where e.value::numeric < 0 or e.value::numeric <> trunc(e.value::numeric)) then
        raise exception 'INVALID_TARGET';
      end if;
      select coalesce(sum(value::numeric), 0) into v_sum from jsonb_each_text(p_custom);
      if v_sum <> v_plan.target_budget then
        raise exception 'CUSTOM_SUM_MISMATCH: Σ target custom (%) ≠ target budget (%)', v_sum, v_plan.target_budget;
      end if;
      update public.plan_members pm set
        target_amount = (p_custom ->> pm.user_id::text)::bigint,
        percentage = null
      where pm.plan_id = p_plan_id and pm.status = 'active';
    else
      if exists (
        select 1 from jsonb_each_text(p_custom) e
        where e.value::numeric < 0 or e.value::numeric > 100 or e.value::numeric <> round(e.value::numeric, 2)
      ) then
        raise exception 'INVALID_PERCENTAGE';
      end if;
      select coalesce(sum(value::numeric), 0) into v_sum from jsonb_each_text(p_custom);
      if v_sum <> 100 then raise exception 'PERCENTAGE_SUM_MISMATCH'; end if;

      with shares as (
        select pm.id, pm.user_id,
          (p_custom ->> pm.user_id::text)::numeric as percentage,
          floor(v_plan.target_budget::numeric * (p_custom ->> pm.user_id::text)::numeric / 100)::bigint as base_amount,
          (v_plan.target_budget::numeric * (p_custom ->> pm.user_id::text)::numeric / 100)
            - floor(v_plan.target_budget::numeric * (p_custom ->> pm.user_id::text)::numeric / 100) as remainder
        from public.plan_members pm
        where pm.plan_id = p_plan_id and pm.status = 'active'
      ), ranked as (
        select *, row_number() over (order by remainder desc, user_id) as rank,
          v_plan.target_budget - sum(base_amount) over () as remaining
        from shares
      )
      update public.plan_members pm set
        target_amount = ranked.base_amount + case when ranked.rank <= ranked.remaining then 1 else 0 end,
        percentage = ranked.percentage
      from ranked
      where pm.id = ranked.id;
    end if;
    update public.plans set split_method = p_method::public.split_method,
      target_version = target_version + 1
      where id = p_plan_id;
  end if;

  perform public.log_activity(p_plan_id, 'targets_updated', 'plan', p_plan_id,
    jsonb_build_object('split_method', v_plan.split_method),
    jsonb_build_object('split_method', p_method, 'targets', p_custom));
  perform public.notify_plan_members(p_plan_id, 'targets_changed',
    jsonb_build_object('plan_id', p_plan_id, 'method', p_method),
    '/plans/' || p_plan_id, v_uid);
end;
$$;
revoke execute on function public.set_contribution_targets(uuid, text, jsonb) from public;
grant execute on function public.set_contribution_targets(uuid, text, jsonb) to authenticated;
