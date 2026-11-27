-- Barengan — 03_functions: RPC atomik (PRD v1.2 §8.6, §9.5)
-- Semua operasi tulis keuangan/plan lewat fungsi ini: satu transaksi, cek role,
-- idempotency key, activity log. SECURITY DEFINER + search_path terkunci.

-- ============ HELPER INTERNAL (tanpa grant ke pengguna) ============

create or replace function public.require_verified_user()
returns uuid language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_status public.profile_status;
  v_confirmed timestamptz;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  select p.status into v_status from public.profiles p where p.id = v_uid;
  if v_status is null or v_status <> 'active' then
    raise exception 'ACCOUNT_SUSPENDED';
  end if;
  select u.email_confirmed_at into v_confirmed from auth.users u where u.id = v_uid;
  if v_confirmed is null then
    raise exception 'EMAIL_NOT_VERIFIED';
  end if;
  return v_uid;
end;
$$;
revoke execute on function public.require_verified_user() from public;

create or replace function public.log_activity(
  p_plan_id uuid, p_action text, p_entity_type text, p_entity_id uuid,
  p_old jsonb default null, p_new jsonb default null
) returns void language sql security definer
set search_path = public, extensions, pg_temp as $$
  insert into public.activity_logs (plan_id, actor_id, action, entity_type, entity_id, old_values, new_values)
  values (p_plan_id, auth.uid(), p_action, p_entity_type, p_entity_id, p_old, p_new);
$$;
revoke execute on function public.log_activity(uuid, text, text, uuid, jsonb, jsonb) from public;

create or replace function public.notify_user(p_user_id uuid, p_type text, p_data jsonb, p_link text)
returns void language sql security definer
set search_path = public, extensions, pg_temp as $$
  insert into public.notifications (user_id, type, data, link) values (p_user_id, p_type, p_data, p_link);
$$;
revoke execute on function public.notify_user(uuid, text, jsonb, text) from public;

create or replace function public.notify_plan_members(
  p_plan_id uuid, p_type text, p_data jsonb, p_link text, p_except uuid default null
) returns void language sql security definer
set search_path = public, extensions, pg_temp as $$
  insert into public.notifications (user_id, type, data, link)
  select pm.user_id, p_type, p_data, p_link
  from public.plan_members pm
  where pm.plan_id = p_plan_id and pm.status = 'active'
    and (p_except is null or pm.user_id <> p_except);
$$;
revoke execute on function public.notify_plan_members(uuid, text, jsonb, text, uuid) from public;

-- Alokasi Equal Split deterministik: sisa Rp1 dibagikan berurutan user_id (PRD §8.9)
create or replace function public.recompute_equal_targets(p_plan_id uuid)
returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_total bigint;
  v_ids uuid[];
  v_n integer;
  v_base bigint;
  v_rem bigint;
  k integer;
begin
  select p.target_budget into v_total from public.plans p where p.id = p_plan_id;
  select array_agg(pm.id order by pm.user_id) into v_ids
    from public.plan_members pm where pm.plan_id = p_plan_id and pm.status = 'active';
  v_n := coalesce(array_length(v_ids, 1), 0);
  if v_n = 0 then
    return;
  end if;
  v_base := v_total / v_n;
  v_rem := v_total % v_n;
  for k in 1..v_n loop
    update public.plan_members
      set target_amount = v_base + (case when k <= v_rem then 1 else 0 end)
      where id = v_ids[k];
  end loop;
  update public.plans set target_version = target_version + 1 where id = p_plan_id;
end;
$$;
revoke execute on function public.recompute_equal_targets(uuid) from public;

-- Validasi array item budget jsonb: [{name, est_amount, category_id?, sort_order?}]
create or replace function public.validate_budget_items(p_items jsonb)
returns void language plpgsql as $$
declare
  v_item jsonb;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'INVALID_BUDGET_ITEMS';
  end if;
  for v_item in select * from jsonb_array_elements(p_items) loop
    if coalesce(trim(v_item ->> 'name'), '') = '' then
      raise exception 'INVALID_BUDGET_ITEMS: nama item wajib';
    end if;
    if (v_item ->> 'est_amount') is null
       or (v_item ->> 'est_amount') !~ '^[0-9]+$' then
      raise exception 'INVALID_BUDGET_ITEMS: nominal harus bilangan bulat >= 0';
    end if;
  end loop;
end;
$$;
revoke execute on function public.validate_budget_items(jsonb) from public;

-- ============ RATE LIMIT (dipakai server action auth; anon boleh) ============

create or replace function public.check_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_ok boolean;
begin
  insert into public.rate_limits as rl (key, hits, window_start)
  values (p_key, 1, now())
  on conflict (key) do update set
    hits = case
      when rl.window_start < now() - make_interval(secs => p_window_seconds) then 1
      else rl.hits + 1 end,
    window_start = case
      when rl.window_start < now() - make_interval(secs => p_window_seconds) then now()
      else rl.window_start end
  returning (rl.hits <= p_max) into v_ok;
  return v_ok;
end;
$$;
revoke execute on function public.check_rate_limit(text, integer, integer) from public;
grant execute on function public.check_rate_limit(text, integer, integer) to anon, authenticated;

-- ============ PLAN ============

create or replace function public.create_custom_plan(
  p_name text,
  p_description text default '',
  p_category_id uuid default null,
  p_target_budget bigint default null,
  p_start_date date default null,
  p_target_date date default null,
  p_group_id uuid default null,
  p_split_method text default 'equal',
  p_uses_cash_fund boolean default true,
  p_max_members integer default null,
  p_budget_items jsonb default '[]',
  p_idempotency_key uuid default null
) returns uuid language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_existing uuid;
  v_plan_id uuid;
  v_total bigint;
  v_item jsonb;
  v_sort integer := 0;
begin
  v_uid := public.require_verified_user();
  if p_idempotency_key is not null then
    select id into v_existing from public.plans where idempotency_key = p_idempotency_key;
    if v_existing is not null then
      return v_existing;
    end if;
  end if;
  if coalesce(trim(p_name), '') = '' or char_length(p_name) > 120 then
    raise exception 'INVALID_NAME';
  end if;
  if p_split_method not in ('equal', 'custom') then
    raise exception 'SPLIT_METHOD_NOT_AVAILABLE';
  end if;
  if p_target_date is not null and p_start_date is not null and p_target_date < p_start_date then
    raise exception 'INVALID_DATES';
  end if;
  if p_group_id is not null and not public.is_group_member(p_group_id) then
    raise exception 'FORBIDDEN: bukan anggota grup';
  end if;
  perform public.validate_budget_items(p_budget_items);
  select coalesce(sum((it ->> 'est_amount')::bigint), 0) into v_total
    from jsonb_array_elements(p_budget_items) it;
  if p_target_budget is not null then
    if p_target_budget < 0 then raise exception 'INVALID_BUDGET'; end if;
    v_total := p_target_budget;
  end if;

  insert into public.plans (
    owner_id, group_id, category_id, name, description, target_budget,
    start_date, target_date, split_method, uses_cash_fund, fund_holder_id,
    max_members, idempotency_key
  ) values (
    v_uid, p_group_id, p_category_id, trim(p_name), coalesce(p_description, ''), v_total,
    p_start_date, p_target_date, p_split_method::public.split_method, p_uses_cash_fund,
    case when p_uses_cash_fund then v_uid else null end,
    p_max_members, p_idempotency_key
  ) returning id into v_plan_id;

  for v_item in select * from jsonb_array_elements(p_budget_items) loop
    insert into public.plan_budgets (plan_id, category_id, name, est_amount, sort_order)
    values (
      v_plan_id,
      nullif(v_item ->> 'category_id', '')::uuid,
      trim(v_item ->> 'name'),
      (v_item ->> 'est_amount')::bigint,
      coalesce((v_item ->> 'sort_order')::integer, v_sort)
    );
    v_sort := v_sort + 1;
  end loop;

  insert into public.plan_members (plan_id, user_id, role, target_amount)
  values (v_plan_id, v_uid, 'owner', v_total);

  perform public.log_activity(v_plan_id, 'plan_created', 'plan', v_plan_id, null,
    jsonb_build_object('name', trim(p_name), 'target_budget', v_total, 'source', 'custom'));
  return v_plan_id;
end;
$$;
revoke execute on function public.create_custom_plan(text, text, uuid, bigint, date, date, uuid, text, boolean, integer, jsonb, uuid) from public;
grant execute on function public.create_custom_plan(text, text, uuid, bigint, date, date, uuid, text, boolean, integer, jsonb, uuid) to authenticated;

create or replace function public.create_plan_from_template(
  p_template_id uuid,
  p_name text,
  p_description text default '',
  p_start_date date default null,
  p_target_date date default null,
  p_group_id uuid default null,
  p_split_method text default 'equal',
  p_uses_cash_fund boolean default true,
  p_max_members integer default null,
  p_budget_items jsonb default null,
  p_idempotency_key uuid default null
) returns uuid language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_existing uuid;
  v_template public.plan_templates;
  v_items jsonb;
  v_plan_id uuid;
  v_total bigint;
  v_item jsonb;
  v_sort integer := 0;
begin
  v_uid := public.require_verified_user();
  if p_idempotency_key is not null then
    select id into v_existing from public.plans where idempotency_key = p_idempotency_key;
    if v_existing is not null then
      return v_existing;
    end if;
  end if;
  select * into v_template from public.plan_templates t where t.id = p_template_id and t.is_active;
  if v_template.id is null then
    raise exception 'TEMPLATE_NOT_FOUND';
  end if;
  if coalesce(trim(p_name), '') = '' or char_length(p_name) > 120 then
    raise exception 'INVALID_NAME';
  end if;
  if p_split_method not in ('equal', 'custom') then
    raise exception 'SPLIT_METHOD_NOT_AVAILABLE';
  end if;
  if p_target_date is not null and p_start_date is not null and p_target_date < p_start_date then
    raise exception 'INVALID_DATES';
  end if;
  if p_group_id is not null and not public.is_group_member(p_group_id) then
    raise exception 'FORBIDDEN: bukan anggota grup';
  end if;

  -- Snapshot: salin item template (atau versi edit dari pengguna). Template asli tidak berubah.
  if p_budget_items is null then
    select coalesce(jsonb_agg(jsonb_build_object(
      'name', ti.name, 'est_amount', ti.est_amount, 'sort_order', ti.sort_order
    ) order by ti.sort_order), '[]'::jsonb) into v_items
    from public.plan_template_items ti where ti.template_id = p_template_id;
  else
    v_items := p_budget_items;
  end if;
  perform public.validate_budget_items(v_items);
  select coalesce(sum((it ->> 'est_amount')::bigint), 0) into v_total
    from jsonb_array_elements(v_items) it;

  insert into public.plans (
    owner_id, group_id, template_id, category_id, name, description, target_budget,
    start_date, target_date, split_method, uses_cash_fund, fund_holder_id,
    max_members, idempotency_key
  ) values (
    v_uid, p_group_id, p_template_id, v_template.category_id, trim(p_name),
    coalesce(p_description, ''), v_total,
    p_start_date, p_target_date, p_split_method::public.split_method, p_uses_cash_fund,
    case when p_uses_cash_fund then v_uid else null end,
    p_max_members, p_idempotency_key
  ) returning id into v_plan_id;

  for v_item in select * from jsonb_array_elements(v_items) loop
    insert into public.plan_budgets (plan_id, category_id, name, est_amount, sort_order)
    values (
      v_plan_id,
      nullif(v_item ->> 'category_id', '')::uuid,
      trim(v_item ->> 'name'),
      (v_item ->> 'est_amount')::bigint,
      coalesce((v_item ->> 'sort_order')::integer, v_sort)
    );
    v_sort := v_sort + 1;
  end loop;

  insert into public.plan_members (plan_id, user_id, role, target_amount)
  values (v_plan_id, v_uid, 'owner', v_total);

  perform public.log_activity(v_plan_id, 'plan_created', 'plan', v_plan_id, null,
    jsonb_build_object('name', trim(p_name), 'target_budget', v_total, 'source', 'template', 'template_id', p_template_id));
  return v_plan_id;
end;
$$;
revoke execute on function public.create_plan_from_template(uuid, text, text, date, date, uuid, text, boolean, integer, jsonb, uuid) from public;
grant execute on function public.create_plan_from_template(uuid, text, text, date, date, uuid, text, boolean, integer, jsonb, uuid) to authenticated;

create or replace function public.update_plan(
  p_plan_id uuid,
  p_name text default null,
  p_description text default null,
  p_start_date date default null,
  p_target_date date default null,
  p_max_members integer default null,
  p_treasurer_can_edit_budget boolean default null
) returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_old public.plans;
begin
  v_uid := public.require_verified_user();
  select * into v_old from public.plans where id = p_plan_id;
  if v_old.id is null then raise exception 'PLAN_NOT_FOUND'; end if;
  if not public.is_plan_owner(p_plan_id) then raise exception 'FORBIDDEN'; end if;
  if v_old.status in ('completed', 'cancelled') then raise exception 'PLAN_READ_ONLY'; end if;
  if p_name is not null and (coalesce(trim(p_name), '') = '' or char_length(p_name) > 120) then
    raise exception 'INVALID_NAME';
  end if;
  if p_target_date is not null and p_start_date is not null and p_target_date < p_start_date then
    raise exception 'INVALID_DATES';
  end if;

  update public.plans set
    name = coalesce(trim(p_name), name),
    description = coalesce(p_description, description),
    start_date = coalesce(p_start_date, start_date),
    target_date = coalesce(p_target_date, target_date),
    max_members = coalesce(p_max_members, max_members),
    treasurer_can_edit_budget = coalesce(p_treasurer_can_edit_budget, treasurer_can_edit_budget)
  where id = p_plan_id;

  perform public.log_activity(p_plan_id, 'plan_updated', 'plan', p_plan_id,
    jsonb_build_object('name', v_old.name, 'description', v_old.description,
      'start_date', v_old.start_date, 'target_date', v_old.target_date, 'max_members', v_old.max_members),
    jsonb_build_object('name', coalesce(trim(p_name), v_old.name),
      'description', coalesce(p_description, v_old.description),
      'start_date', coalesce(p_start_date, v_old.start_date),
      'target_date', coalesce(p_target_date, v_old.target_date),
      'max_members', coalesce(p_max_members, v_old.max_members)));
end;
$$;
revoke execute on function public.update_plan(uuid, text, text, date, date, integer, boolean) from public;
grant execute on function public.update_plan(uuid, text, text, date, date, integer, boolean) to authenticated;

-- ============ BUDGET & TARGET KONTRIBUSI ============

create or replace function public.replace_budget_items(
  p_plan_id uuid,
  p_items jsonb,
  p_target_budget bigint default null,
  p_reason text default null,
  p_custom_targets jsonb default null
) returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_plan public.plans;
  v_old_items jsonb;
  v_old_target bigint;
  v_total bigint;
  v_target bigint;
  v_item jsonb;
  v_sort integer := 0;
  v_sum_custom bigint;
  v_entry record;
begin
  v_uid := public.require_verified_user();
  select * into v_plan from public.plans where id = p_plan_id;
  if v_plan.id is null then raise exception 'PLAN_NOT_FOUND'; end if;
  if not (public.is_plan_owner(p_plan_id)
          or (public.plan_role(p_plan_id) = 'treasurer' and v_plan.treasurer_can_edit_budget)) then
    raise exception 'FORBIDDEN';
  end if;
  if v_plan.status in ('completed', 'cancelled') then raise exception 'PLAN_READ_ONLY'; end if;
  if v_plan.status <> 'planning' and coalesce(trim(p_reason), '') = '' then
    raise exception 'REASON_REQUIRED: perubahan budget setelah Planning wajib menyertakan alasan';
  end if;
  perform public.validate_budget_items(p_items);
  select coalesce(sum((it ->> 'est_amount')::bigint), 0) into v_total
    from jsonb_array_elements(p_items) it;
  v_target := coalesce(p_target_budget, v_total);
  if v_target < 0 then raise exception 'INVALID_BUDGET'; end if;

  if v_plan.split_method = 'custom' then
    if p_custom_targets is null then
      raise exception 'CUSTOM_TARGETS_REQUIRED';
    end if;
    select coalesce(sum(value::bigint), 0) into v_sum_custom
      from jsonb_each_text(p_custom_targets);
    if v_sum_custom <> v_target then
      raise exception 'CUSTOM_SUM_MISMATCH: Σ target custom (%) ≠ target budget (%)', v_sum_custom, v_target;
    end if;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('name', b.name, 'est_amount', b.est_amount, 'sort_order', b.sort_order) order by b.sort_order), '[]'::jsonb)
    into v_old_items from public.plan_budgets b where b.plan_id = p_plan_id;
  v_old_target := v_plan.target_budget;

  delete from public.plan_budgets where plan_id = p_plan_id;
  for v_item in select * from jsonb_array_elements(p_items) loop
    insert into public.plan_budgets (plan_id, category_id, name, est_amount, sort_order)
    values (p_plan_id, nullif(v_item ->> 'category_id', '')::uuid,
      trim(v_item ->> 'name'), (v_item ->> 'est_amount')::bigint,
      coalesce((v_item ->> 'sort_order')::integer, v_sort));
    v_sort := v_sort + 1;
  end loop;

  update public.plans set target_budget = v_target where id = p_plan_id;

  if v_plan.split_method = 'equal' then
    perform public.recompute_equal_targets(p_plan_id);
  else
    for v_entry in select key, value from jsonb_each_text(p_custom_targets) loop
      update public.plan_members pm set target_amount = v_entry.value::bigint
      from public.profiles pr
      where pm.plan_id = p_plan_id and pm.user_id = pr.id
        and pr.id = v_entry.key::uuid and pm.status = 'active';
    end loop;
    update public.plans set target_version = target_version + 1 where id = p_plan_id;
  end if;

  perform public.log_activity(p_plan_id, 'budget_updated', 'plan', p_plan_id,
    jsonb_build_object('items', v_old_items, 'target_budget', v_old_target),
    jsonb_build_object('items', p_items, 'target_budget', v_target, 'reason', p_reason));
  perform public.notify_plan_members(p_plan_id, 'budget_changed',
    jsonb_build_object('plan_id', p_plan_id, 'old_target', v_old_target, 'new_target', v_target, 'reason', p_reason),
    '/plans/' || p_plan_id || '/budget', v_uid);
end;
$$;
revoke execute on function public.replace_budget_items(uuid, jsonb, bigint, text, jsonb) from public;
grant execute on function public.replace_budget_items(uuid, jsonb, bigint, text, jsonb) to authenticated;

create or replace function public.set_contribution_targets(
  p_plan_id uuid,
  p_method text,
  p_custom jsonb default null
) returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_plan public.plans;
  v_sum bigint;
  v_active integer;
  v_mapped integer;
  v_entry record;
begin
  v_uid := public.require_verified_user();
  select * into v_plan from public.plans where id = p_plan_id;
  if v_plan.id is null then raise exception 'PLAN_NOT_FOUND'; end if;
  if not public.is_plan_owner(p_plan_id) then raise exception 'FORBIDDEN'; end if;
  if v_plan.status in ('completed', 'cancelled') then raise exception 'PLAN_READ_ONLY'; end if;
  if p_method not in ('equal', 'custom') then
    raise exception 'SPLIT_METHOD_NOT_AVAILABLE';
  end if;

  if p_method = 'custom' then
    if p_custom is null then raise exception 'CUSTOM_TARGETS_REQUIRED'; end if;
    select coalesce(sum(value::bigint), 0) into v_sum from jsonb_each_text(p_custom);
    if v_sum <> v_plan.target_budget then
      raise exception 'CUSTOM_SUM_MISMATCH: Σ target custom (%) ≠ target budget (%)', v_sum, v_plan.target_budget;
    end if;
    select count(*) into v_active from public.plan_members where plan_id = p_plan_id and status = 'active';
    select count(*) into v_mapped from public.plan_members pm
      where pm.plan_id = p_plan_id and pm.status = 'active'
        and p_custom ? pm.user_id::text;
    if v_mapped <> v_active then
      raise exception 'CUSTOM_TARGETS_INCOMPLETE: semua anggota aktif harus punya target';
    end if;
    for v_entry in select key, value from jsonb_each_text(p_custom) loop
      update public.plan_members set target_amount = v_entry.value::bigint
      where plan_id = p_plan_id and user_id = v_entry.key::uuid and status = 'active';
    end loop;
    update public.plans set split_method = 'custom', target_version = target_version + 1 where id = p_plan_id;
  else
    update public.plans set split_method = 'equal' where id = p_plan_id;
    perform public.recompute_equal_targets(p_plan_id);
  end if;

  perform public.log_activity(p_plan_id, 'targets_updated', 'plan', p_plan_id,
    jsonb_build_object('split_method', v_plan.split_method),
    jsonb_build_object('split_method', p_method, 'custom', p_custom));
  perform public.notify_plan_members(p_plan_id, 'targets_changed',
    jsonb_build_object('plan_id', p_plan_id, 'method', p_method),
    '/plans/' || p_plan_id || '/contributions', v_uid);
end;
$$;
revoke execute on function public.set_contribution_targets(uuid, text, jsonb) from public;
grant execute on function public.set_contribution_targets(uuid, text, jsonb) to authenticated;

-- ============ STATUS PLAN ============

create or replace function public.change_plan_status(
  p_plan_id uuid,
  p_to text,
  p_reason text default null,
  p_fund_disposition text default null
) returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_plan public.plans;
  v_pending integer;
  v_paid_contrib bigint;
  v_fund_expenses bigint;
  v_refunds bigint;
  v_remaining bigint;
  v_allowed boolean := false;
begin
  v_uid := public.require_verified_user();
  select * into v_plan from public.plans where id = p_plan_id;
  if v_plan.id is null then raise exception 'PLAN_NOT_FOUND'; end if;
  if not public.is_plan_owner(p_plan_id) then raise exception 'FORBIDDEN'; end if;
  if p_to not in ('planning', 'collecting', 'in_progress', 'completed', 'cancelled') then
    raise exception 'INVALID_STATUS';
  end if;

  -- Transisi yang diizinkan (PRD §6.5)
  v_allowed := case v_plan.status::text
    when 'planning' then p_to in ('collecting', 'cancelled')
    when 'collecting' then p_to in ('in_progress', 'planning', 'cancelled')
    when 'in_progress' then p_to in ('completed', 'cancelled')
    when 'completed' then p_to = 'in_progress' and v_plan.archived_at is null
    else false end;
  if not v_allowed then
    raise exception 'INVALID_TRANSITION: % → %', v_plan.status, p_to;
  end if;

  if v_plan.status = 'collecting' and p_to = 'planning' then
    select count(*) into v_pending from public.contributions
      where plan_id = p_plan_id and status = 'paid';
    if v_pending > 0 then
      raise exception 'HAS_CONFIRMED_CONTRIBUTIONS: tidak dapat kembali ke Planning';
    end if;
  end if;

  if p_to = 'cancelled' and coalesce(trim(p_reason), '') = '' then
    raise exception 'REASON_REQUIRED: pembatalan wajib menyertakan alasan';
  end if;

  if p_to = 'completed' then
    select count(*) into v_pending from public.contributions
      where plan_id = p_plan_id and status = 'pending';
    select v_pending + count(*) into v_pending from public.settlements
      where plan_id = p_plan_id and status = 'pending';
    if v_pending > 0 then
      raise exception 'PENDING_TRANSACTIONS: masih ada transaksi menunggu verifikasi/konfirmasi';
    end if;
    if v_plan.uses_cash_fund then
      select coalesce(sum(case when c.reverses_id is not null then -c.amount else c.amount end), 0)
        into v_paid_contrib from public.contributions c where c.plan_id = p_plan_id and c.status = 'paid';
      select coalesce(sum(case when e.reverses_id is not null then -e.amount else e.amount end), 0)
        into v_fund_expenses from public.expenses e
        where e.plan_id = p_plan_id and e.payer_type = 'fund' and e.deleted_at is null;
      select coalesce(sum(case when s.reverses_id is not null then -s.amount else s.amount end), 0)
        into v_refunds from public.settlements s
        where s.plan_id = p_plan_id and s.type = 'refund' and s.status = 'paid';
      v_remaining := v_paid_contrib - v_fund_expenses - v_refunds;
      if v_remaining > 0 and (p_fund_disposition is null or p_fund_disposition not in
          ('return_proportional', 'return_equal', 'transfer', 'donate')) then
        raise exception 'FUND_DISPOSITION_REQUIRED: sisa dana kas harus ditetapkan penyelesaiannya';
      end if;
    end if;
  end if;

  update public.plans set status = p_to::public.plan_status where id = p_plan_id;
  insert into public.plan_status_history (plan_id, from_status, to_status, actor_id, reason)
  values (p_plan_id, v_plan.status, p_to::public.plan_status, v_uid, p_reason);
  perform public.log_activity(p_plan_id, 'status_changed', 'plan', p_plan_id,
    jsonb_build_object('status', v_plan.status),
    jsonb_build_object('status', p_to, 'reason', p_reason, 'fund_disposition', p_fund_disposition));
  perform public.notify_plan_members(p_plan_id, 'plan_status_changed',
    jsonb_build_object('plan_id', p_plan_id, 'status', p_to, 'reason', p_reason),
    '/plans/' || p_plan_id, v_uid);
end;
$$;
revoke execute on function public.change_plan_status(uuid, text, text, text) from public;
grant execute on function public.change_plan_status(uuid, text, text, text) to authenticated;

-- ============ UNDANGAN ============

create or replace function public.create_invitation(
  p_plan_id uuid default null,
  p_group_id uuid default null,
  p_expires_days integer default 7,
  p_max_uses integer default null
) returns text language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_token text;
  v_id uuid;
begin
  v_uid := public.require_verified_user();
  if (p_plan_id is null) = (p_group_id is null) then
    raise exception 'INVALID_INVITATION_SCOPE';
  end if;
  if p_plan_id is not null and not public.is_plan_owner(p_plan_id) then
    raise exception 'FORBIDDEN';
  end if;
  if p_group_id is not null and not public.is_group_admin(p_group_id) then
    raise exception 'FORBIDDEN';
  end if;
  if p_expires_days < 1 or p_expires_days > 30 then
    raise exception 'INVALID_EXPIRY';
  end if;

  -- 256 bit entropi (PRD INV-02: >= 128 bit); yang disimpan hanya hash.
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.invitations (plan_id, group_id, token_hash, expires_at, max_uses, created_by)
  values (p_plan_id, p_group_id, encode(extensions.digest(v_token, 'sha256'), 'hex'),
    now() + make_interval(days => p_expires_days), p_max_uses, v_uid)
  returning id into v_id;

  perform public.log_activity(p_plan_id, 'invitation_created', 'invitation', v_id, null,
    jsonb_build_object('group_id', p_group_id, 'expires_days', p_expires_days, 'max_uses', p_max_uses));
  return v_token;
end;
$$;
revoke execute on function public.create_invitation(uuid, uuid, integer, integer) from public;
grant execute on function public.create_invitation(uuid, uuid, integer, integer) to authenticated;

create or replace function public.revoke_invitation(p_invitation_id uuid)
returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_inv public.invitations;
begin
  v_uid := public.require_verified_user();
  select * into v_inv from public.invitations where id = p_invitation_id;
  if v_inv.id is null then raise exception 'INVITATION_NOT_FOUND'; end if;
  if not ((v_inv.plan_id is not null and public.is_plan_owner(v_inv.plan_id))
          or (v_inv.group_id is not null and public.is_group_admin(v_inv.group_id))) then
    raise exception 'FORBIDDEN';
  end if;
  update public.invitations set revoked_at = now() where id = p_invitation_id;
  perform public.log_activity(v_inv.plan_id, 'invitation_revoked', 'invitation', p_invitation_id, null, null);
end;
$$;
revoke execute on function public.revoke_invitation(uuid) from public;
grant execute on function public.revoke_invitation(uuid) to authenticated;

create or replace function public.join_via_invitation(p_token text)
returns jsonb language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_hash text;
  v_inv public.invitations;
  v_plan public.plans;
  v_group public.groups;
  v_existing public.plan_members;
  v_gm public.group_members;
  v_active integer;
  v_new_target bigint;
begin
  v_uid := public.require_verified_user();
  v_hash := encode(extensions.digest(p_token, 'sha256'), 'hex');
  select * into v_inv from public.invitations
    where token_hash = v_hash and revoked_at is null and expires_at > now()
    for update;
  if v_inv.id is null then
    raise exception 'INVITATION_INVALID: tautan tidak valid, kedaluwarsa, atau dicabut';
  end if;
  if v_inv.max_uses is not null and v_inv.used_count >= v_inv.max_uses then
    raise exception 'INVITATION_FULL: undangan sudah mencapai batas pemakaian';
  end if;

  if v_inv.plan_id is not null then
    select * into v_plan from public.plans where id = v_inv.plan_id;
    if v_plan.status not in ('planning', 'collecting', 'in_progress') then
      raise exception 'PLAN_CLOSED: plan sudah selesai atau dibatalkan';
    end if;
    select count(*) into v_active from public.plan_members
      where plan_id = v_plan.id and status = 'active';
    select * into v_existing from public.plan_members
      where plan_id = v_plan.id and user_id = v_uid;
    if v_existing.id is not null and v_existing.status = 'active' then
      return jsonb_build_object('kind', 'plan', 'id', v_plan.id, 'name', v_plan.name, 'already', true);
    end if;
    if v_plan.max_members is not null and v_active >= v_plan.max_members then
      raise exception 'PLAN_FULL: plan mencapai batas maksimum anggota';
    end if;

    if v_existing.id is not null then
      update public.plan_members set status = 'active', left_at = null, joined_at = now(), role = 'member'
        where id = v_existing.id;
    else
      insert into public.plan_members (plan_id, user_id, role) values (v_plan.id, v_uid, 'member');
    end if;

    if v_plan.split_method = 'equal' then
      perform public.recompute_equal_targets(v_plan.id);
      select pm.target_amount into v_new_target from public.plan_members pm
        where pm.plan_id = v_plan.id and pm.user_id = v_uid;
      perform public.notify_user(v_plan.owner_id, 'member_joined',
        jsonb_build_object('plan_id', v_plan.id, 'plan_name', v_plan.name,
          'new_member', v_uid, 'new_target_per_member', v_new_target,
          'note', 'Target kontribusi Equal Split dihitung ulang'),
        '/plans/' || v_plan.id || '/members');
    end if;

    update public.invitations set used_count = used_count + 1 where id = v_inv.id;
    perform public.log_activity(v_plan.id, 'member_joined', 'plan_member', v_existing.id, null,
      jsonb_build_object('user_id', v_uid, 'via', 'invitation'));
    return jsonb_build_object('kind', 'plan', 'id', v_plan.id, 'name', v_plan.name, 'already', false);
  else
    select * into v_group from public.groups where id = v_inv.group_id;
    if v_group.archived_at is not null then
      raise exception 'GROUP_ARCHIVED';
    end if;
    select * into v_gm from public.group_members where group_id = v_group.id and user_id = v_uid;
    if v_gm.id is not null and v_gm.left_at is null then
      return jsonb_build_object('kind', 'group', 'id', v_group.id, 'name', v_group.name, 'already', true);
    end if;
    if v_gm.id is not null then
      update public.group_members set left_at = null, joined_at = now(), role = 'member' where id = v_gm.id;
    else
      insert into public.group_members (group_id, user_id, role) values (v_group.id, v_uid, 'member');
    end if;
    update public.invitations set used_count = used_count + 1 where id = v_inv.id;
    perform public.log_activity(null, 'group_member_joined', 'group_member', v_gm.id, null,
      jsonb_build_object('user_id', v_uid, 'group_id', v_group.id));
    return jsonb_build_object('kind', 'group', 'id', v_group.id, 'name', v_group.name, 'already', false);
  end if;
end;
$$;
revoke execute on function public.join_via_invitation(text) from public;
grant execute on function public.join_via_invitation(text) to authenticated;

-- ============ KEANGGOTAAN PLAN ============

create or replace function public.leave_plan(p_plan_id uuid)
returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_pm public.plan_members;
  v_balances jsonb;
  v_net bigint;
  v_pending integer;
begin
  v_uid := public.require_verified_user();
  select * into v_pm from public.plan_members
    where plan_id = p_plan_id and user_id = v_uid and status = 'active';
  if v_pm.id is null then raise exception 'NOT_A_MEMBER'; end if;
  if v_pm.role = 'owner' then
    raise exception 'OWNER_MUST_TRANSFER: transfer ownership sebelum keluar';
  end if;

  v_balances := public.compute_balances(p_plan_id);
  select (m ->> 'net')::bigint into v_net
    from jsonb_array_elements(v_balances -> 'members') m
    where (m ->> 'member_id')::uuid = v_pm.id;
  select count(*) into v_pending from public.contributions c
    where c.plan_id = p_plan_id and c.member_id = v_pm.id and c.status = 'pending';
  select v_pending + count(*) into v_pending from public.settlements s
    where s.plan_id = p_plan_id and s.status = 'pending'
      and (s.from_member_id = v_pm.id or s.to_member_id = v_pm.id);
  if coalesce(v_net, 0) <> 0 or v_pending > 0 then
    raise exception 'OBLIGATIONS_REMAIN: selesaikan saldo dan transaksi tertunda sebelum keluar';
  end if;

  update public.plan_members set status = 'left', left_at = now() where id = v_pm.id;
  if (select split_method from public.plans where id = p_plan_id) = 'equal' then
    perform public.recompute_equal_targets(p_plan_id);
  end if;
  perform public.log_activity(p_plan_id, 'member_left', 'plan_member', v_pm.id, null,
    jsonb_build_object('user_id', v_uid));
end;
$$;
revoke execute on function public.leave_plan(uuid) from public;
grant execute on function public.leave_plan(uuid) to authenticated;

create or replace function public.remove_plan_member(p_plan_id uuid, p_user_id uuid)
returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_pm public.plan_members;
  v_balances jsonb;
  v_net bigint;
  v_pending integer;
begin
  v_uid := public.require_verified_user();
  if not public.is_plan_owner(p_plan_id) then raise exception 'FORBIDDEN'; end if;
  select * into v_pm from public.plan_members
    where plan_id = p_plan_id and user_id = p_user_id and status = 'active';
  if v_pm.id is null then raise exception 'NOT_A_MEMBER'; end if;
  if v_pm.role = 'owner' then raise exception 'CANNOT_REMOVE_OWNER'; end if;

  v_balances := public.compute_balances(p_plan_id);
  select (m ->> 'net')::bigint into v_net
    from jsonb_array_elements(v_balances -> 'members') m
    where (m ->> 'member_id')::uuid = v_pm.id;
  select count(*) into v_pending from public.contributions c
    where c.plan_id = p_plan_id and c.member_id = v_pm.id and c.status = 'pending';
  select v_pending + count(*) into v_pending from public.settlements s
    where s.plan_id = p_plan_id and s.status = 'pending'
      and (s.from_member_id = v_pm.id or s.to_member_id = v_pm.id);
  if coalesce(v_net, 0) <> 0 or v_pending > 0 then
    raise exception 'OBLIGATIONS_REMAIN: anggota masih memiliki saldo/transaksi tertunda';
  end if;

  update public.plan_members set status = 'removed', left_at = now() where id = v_pm.id;
  if (select split_method from public.plans where id = p_plan_id) = 'equal' then
    perform public.recompute_equal_targets(p_plan_id);
  end if;
  perform public.log_activity(p_plan_id, 'member_removed', 'plan_member', v_pm.id, null,
    jsonb_build_object('user_id', p_user_id));
  perform public.notify_user(p_user_id, 'removed_from_plan',
    jsonb_build_object('plan_id', p_plan_id), '/plans');
end;
$$;
revoke execute on function public.remove_plan_member(uuid, uuid) from public;
grant execute on function public.remove_plan_member(uuid, uuid) to authenticated;

create or replace function public.transfer_ownership(p_plan_id uuid, p_to_user_id uuid)
returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_to public.plan_members;
begin
  v_uid := public.require_verified_user();
  if not public.is_plan_owner(p_plan_id) then raise exception 'FORBIDDEN'; end if;
  select * into v_to from public.plan_members
    where plan_id = p_plan_id and user_id = p_to_user_id and status = 'active';
  if v_to.id is null then raise exception 'TARGET_NOT_MEMBER'; end if;
  update public.plan_members set role = 'member' where plan_id = p_plan_id and user_id = v_uid;
  update public.plan_members set role = 'owner' where id = v_to.id;
  update public.plans set owner_id = p_to_user_id where id = p_plan_id;
  perform public.log_activity(p_plan_id, 'ownership_transferred', 'plan', p_plan_id,
    jsonb_build_object('owner_id', v_uid), jsonb_build_object('owner_id', p_to_user_id));
  perform public.notify_user(p_to_user_id, 'ownership_received',
    jsonb_build_object('plan_id', p_plan_id), '/plans/' || p_plan_id);
end;
$$;
revoke execute on function public.transfer_ownership(uuid, uuid) from public;
grant execute on function public.transfer_ownership(uuid, uuid) to authenticated;

create or replace function public.set_plan_role(p_plan_id uuid, p_user_id uuid, p_role text)
returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
begin
  v_uid := public.require_verified_user();
  if not public.is_plan_owner(p_plan_id) then raise exception 'FORBIDDEN'; end if;
  if p_role not in ('treasurer', 'member') then raise exception 'INVALID_ROLE'; end if;
  update public.plan_members set role = p_role::public.plan_role
    where plan_id = p_plan_id and user_id = p_user_id and status = 'active';
  if not found then raise exception 'NOT_A_MEMBER'; end if;
  perform public.log_activity(p_plan_id, 'role_changed', 'plan_member', null, null,
    jsonb_build_object('user_id', p_user_id, 'role', p_role));
end;
$$;
revoke execute on function public.set_plan_role(uuid, uuid, text) from public;
grant execute on function public.set_plan_role(uuid, uuid, text) to authenticated;

create or replace function public.set_fund_holder(p_plan_id uuid, p_user_id uuid)
returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_plan public.plans;
begin
  v_uid := public.require_verified_user();
  select * into v_plan from public.plans where id = p_plan_id;
  if v_plan.id is null then raise exception 'PLAN_NOT_FOUND'; end if;
  if not public.is_plan_owner(p_plan_id) then raise exception 'FORBIDDEN'; end if;
  if not v_plan.uses_cash_fund then raise exception 'NO_CASH_FUND'; end if;
  if p_user_id is not null and not exists (
    select 1 from public.plan_members where plan_id = p_plan_id and user_id = p_user_id and status = 'active'
  ) then
    raise exception 'NOT_A_MEMBER';
  end if;
  update public.plans set fund_holder_id = p_user_id where id = p_plan_id;
  perform public.log_activity(p_plan_id, 'fund_holder_changed', 'plan', p_plan_id,
    jsonb_build_object('fund_holder_id', v_plan.fund_holder_id),
    jsonb_build_object('fund_holder_id', p_user_id));
end;
$$;
revoke execute on function public.set_fund_holder(uuid, uuid) from public;
grant execute on function public.set_fund_holder(uuid, uuid) to authenticated;

-- ============ GRUP ============

create or replace function public.create_group(p_name text, p_description text default '')
returns uuid language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_group_id uuid;
begin
  v_uid := public.require_verified_user();
  if coalesce(trim(p_name), '') = '' or char_length(p_name) > 100 then
    raise exception 'INVALID_NAME';
  end if;
  insert into public.groups (name, description, owner_id)
  values (trim(p_name), coalesce(p_description, ''), v_uid)
  returning id into v_group_id;
  insert into public.group_members (group_id, user_id, role) values (v_group_id, v_uid, 'admin');
  perform public.log_activity(null, 'group_created', 'group', v_group_id, null,
    jsonb_build_object('name', trim(p_name)));
  return v_group_id;
end;
$$;
revoke execute on function public.create_group(text, text) from public;
grant execute on function public.create_group(text, text) to authenticated;

create or replace function public.update_group(p_group_id uuid, p_name text, p_description text)
returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
begin
  v_uid := public.require_verified_user();
  if not public.is_group_admin(p_group_id) then raise exception 'FORBIDDEN'; end if;
  if coalesce(trim(p_name), '') = '' or char_length(p_name) > 100 then
    raise exception 'INVALID_NAME';
  end if;
  update public.groups set name = trim(p_name), description = coalesce(p_description, '')
    where id = p_group_id;
  perform public.log_activity(null, 'group_updated', 'group', p_group_id, null,
    jsonb_build_object('name', trim(p_name)));
end;
$$;
revoke execute on function public.update_group(uuid, text, text) from public;
grant execute on function public.update_group(uuid, text, text) to authenticated;

create or replace function public.leave_group(p_group_id uuid)
returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_owner uuid;
begin
  v_uid := public.require_verified_user();
  select g.owner_id into v_owner from public.groups g where g.id = p_group_id;
  if v_owner = v_uid then
    raise exception 'OWNER_MUST_TRANSFER: pindahkan kepemilikan grup sebelum keluar';
  end if;
  update public.group_members set left_at = now()
    where group_id = p_group_id and user_id = v_uid and left_at is null;
  if not found then raise exception 'NOT_A_MEMBER'; end if;
  perform public.log_activity(null, 'group_left', 'group_member', null, null,
    jsonb_build_object('group_id', p_group_id, 'user_id', v_uid));
end;
$$;
revoke execute on function public.leave_group(uuid) from public;
grant execute on function public.leave_group(uuid) to authenticated;

create or replace function public.remove_group_member(p_group_id uuid, p_user_id uuid)
returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_owner uuid;
begin
  v_uid := public.require_verified_user();
  if not public.is_group_admin(p_group_id) then raise exception 'FORBIDDEN'; end if;
  select g.owner_id into v_owner from public.groups g where g.id = p_group_id;
  if p_user_id = v_owner then raise exception 'CANNOT_REMOVE_OWNER'; end if;
  update public.group_members set left_at = now()
    where group_id = p_group_id and user_id = p_user_id and left_at is null;
  if not found then raise exception 'NOT_A_MEMBER'; end if;
  perform public.log_activity(null, 'group_member_removed', 'group_member', null, null,
    jsonb_build_object('group_id', p_group_id, 'user_id', p_user_id));
end;
$$;
revoke execute on function public.remove_group_member(uuid, uuid) from public;
grant execute on function public.remove_group_member(uuid, uuid) to authenticated;

create or replace function public.archive_group(p_group_id uuid)
returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
begin
  v_uid := public.require_verified_user();
  if not public.is_group_admin(p_group_id) then raise exception 'FORBIDDEN'; end if;
  update public.groups set archived_at = now() where id = p_group_id and archived_at is null;
  perform public.log_activity(null, 'group_archived', 'group', p_group_id, null, null);
end;
$$;
revoke execute on function public.archive_group(uuid) from public;
grant execute on function public.archive_group(uuid) to authenticated;

-- ============ ADMIN ============

create or replace function public.admin_upsert_category(
  p_id uuid, p_name text, p_type text, p_is_active boolean
) returns uuid language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_id uuid;
begin
  v_uid := public.require_verified_user();
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'INVALID_NAME'; end if;
  if p_type not in ('plan', 'expense', 'both') then raise exception 'INVALID_TYPE'; end if;
  if p_id is null then
    insert into public.categories (name, type, is_active)
    values (trim(p_name), p_type, p_is_active) returning id into v_id;
  else
    update public.categories set name = trim(p_name), type = p_type, is_active = p_is_active
      where id = p_id returning id into v_id;
    if v_id is null then raise exception 'CATEGORY_NOT_FOUND'; end if;
  end if;
  perform public.log_activity(null, 'category_upserted', 'category', v_id, null,
    jsonb_build_object('name', trim(p_name), 'type', p_type, 'is_active', p_is_active));
  return v_id;
end;
$$;
revoke execute on function public.admin_upsert_category(uuid, text, text, boolean) from public;
grant execute on function public.admin_upsert_category(uuid, text, text, boolean) to authenticated;

create or replace function public.admin_upsert_template(
  p_id uuid,
  p_category_id uuid,
  p_name text,
  p_description text,
  p_cover text,
  p_est_members integer,
  p_est_budget_min bigint,
  p_est_budget_max bigint,
  p_is_active boolean,
  p_items jsonb default null
) returns uuid language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_id uuid;
  v_item jsonb;
  v_sort integer := 0;
begin
  v_uid := public.require_verified_user();
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'INVALID_NAME'; end if;
  if p_est_budget_min < 0 or p_est_budget_max < p_est_budget_min then
    raise exception 'INVALID_BUDGET_RANGE';
  end if;
  if p_items is not null then
    perform public.validate_budget_items(p_items);
  end if;

  if p_id is null then
    insert into public.plan_templates
      (category_id, name, description, cover, est_members, est_budget_min, est_budget_max, is_active)
    values
      (p_category_id, trim(p_name), coalesce(p_description, ''), p_cover,
       greatest(coalesce(p_est_members, 4), 1), p_est_budget_min, p_est_budget_max, p_is_active)
    returning id into v_id;
  else
    update public.plan_templates set
      category_id = p_category_id, name = trim(p_name), description = coalesce(p_description, ''),
      cover = p_cover, est_members = greatest(coalesce(p_est_members, 4), 1),
      est_budget_min = p_est_budget_min, est_budget_max = p_est_budget_max,
      is_active = p_is_active, version = version + 1
    where id = p_id returning id into v_id;
    if v_id is null then raise exception 'TEMPLATE_NOT_FOUND'; end if;
  end if;

  if p_items is not null then
    delete from public.plan_template_items where template_id = v_id;
    for v_item in select * from jsonb_array_elements(p_items) loop
      insert into public.plan_template_items (template_id, name, est_amount, sort_order)
      values (v_id, trim(v_item ->> 'name'), (v_item ->> 'est_amount')::bigint,
        coalesce((v_item ->> 'sort_order')::integer, v_sort));
      v_sort := v_sort + 1;
    end loop;
  end if;

  perform public.log_activity(null, 'template_upserted', 'plan_template', v_id, null,
    jsonb_build_object('name', trim(p_name), 'is_active', p_is_active));
  return v_id;
end;
$$;
revoke execute on function public.admin_upsert_template(uuid, uuid, text, text, text, integer, bigint, bigint, boolean, jsonb) from public;
grant execute on function public.admin_upsert_template(uuid, uuid, text, text, text, integer, bigint, bigint, boolean, jsonb) to authenticated;

-- ============ NOTIFIKASI ============

create or replace function public.mark_notification_read(p_id uuid)
returns void language sql security definer
set search_path = public, extensions, pg_temp as $$
  update public.notifications set read_at = now()
  where id = p_id and user_id = auth.uid() and read_at is null;
$$;
revoke execute on function public.mark_notification_read(uuid) from public;
grant execute on function public.mark_notification_read(uuid) to authenticated;

create or replace function public.mark_all_notifications_read()
returns void language sql security definer
set search_path = public, extensions, pg_temp as $$
  update public.notifications set read_at = now()
  where user_id = auth.uid() and read_at is null;
$$;
revoke execute on function public.mark_all_notifications_read() from public;
grant execute on function public.mark_all_notifications_read() to authenticated;

-- ============ SALDO & REKOMENDASI PELUNASAN (PRD §8.4, §8.5) ============

create or replace function public.compute_balances(p_plan_id uuid)
returns jsonb language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_plan public.plans;
  v_members jsonb;
  v_sum bigint;
  v_paid_contrib bigint;
  v_fund_expenses bigint;
  v_refunds bigint;
  v_gross_remaining bigint;
  v_cash_on_hand bigint;
begin
  if not public.is_plan_member(p_plan_id) then
    raise exception 'FORBIDDEN';
  end if;
  select * into v_plan from public.plans where id = p_plan_id;

  select coalesce(sum(case when c.reverses_id is not null then -c.amount else c.amount end), 0)
    into v_paid_contrib from public.contributions c where c.plan_id = p_plan_id and c.status = 'paid';
  select coalesce(sum(case when e.reverses_id is not null then -e.amount else e.amount end), 0)
    into v_fund_expenses from public.expenses e
    where e.plan_id = p_plan_id and e.payer_type = 'fund' and e.deleted_at is null;
  select coalesce(sum(case when s.reverses_id is not null then -s.amount else s.amount end), 0)
    into v_refunds from public.settlements s
    where s.plan_id = p_plan_id and s.type = 'refund' and s.status = 'paid';
  -- Suku Pemegang Dana memakai sisa kas KOTOR (kontribusi − pengeluaran kas).
  -- Refund mengalir lewat settlement (paid/received) secara simetris; jika suku ini
  -- juga dikurangi refund, refund terhitung ganda dan invarian Σ=0 rusak.
  v_gross_remaining := v_paid_contrib - v_fund_expenses;
  -- Kas fisik di tangan pemegang dana (tampilan §8.3): sudah dikurangi refund.
  v_cash_on_hand := v_gross_remaining - v_refunds;

  select coalesce(jsonb_agg(jsonb_build_object(
    'member_id', pm.id,
    'user_id', pm.user_id,
    'full_name', pr.full_name,
    'role', pm.role,
    'status', pm.status,
    'net',
      (select coalesce(sum(case when c.reverses_id is not null then -c.amount else c.amount end), 0)
         from public.contributions c where c.member_id = pm.id and c.status = 'paid')
      + (select coalesce(sum(case when e.reverses_id is not null then -e.amount else e.amount end), 0)
         from public.expenses e
         where e.payer_type = 'member' and e.payer_member_id = pm.id and e.deleted_at is null)
      - (select coalesce(sum(case when e.reverses_id is not null then -es.amount else es.amount end), 0)
         from public.expense_splits es
         join public.expenses e on e.id = es.expense_id
         where es.member_id = pm.id and e.deleted_at is null)
      - (case when pm.user_id = v_plan.fund_holder_id then v_gross_remaining else 0 end)
      -- Catatan: PRD §8.4 menulis "+ diterima − dibayar", tetapi arah itu membuat saldo
      -- menjauh dari nol setelah pelunasan. Tanda yang benar (saldo → 0 setelah transfer
      -- rekomendasi): bayar mengurangi kewajiban (+paid), terima mengurangi piutang (−received).
      - (select coalesce(sum(case when s.reverses_id is not null then -s.amount else s.amount end), 0)
         from public.settlements s where s.to_member_id = pm.id and s.status = 'paid')
      + (select coalesce(sum(case when s.reverses_id is not null then -s.amount else s.amount end), 0)
         from public.settlements s where s.from_member_id = pm.id and s.status = 'paid')
  ) order by pm.user_id), '[]'::jsonb)
  into v_members
  from public.plan_members pm
  join public.profiles pr on pr.id = pm.user_id
  where pm.plan_id = p_plan_id;

  select coalesce(sum((m ->> 'net')::bigint), 0) into v_sum
    from jsonb_array_elements(v_members) m;

  return jsonb_build_object(
    'members', v_members,
    'fund_remaining', v_cash_on_hand,
    'sum', v_sum
  );
end;
$$;
revoke execute on function public.compute_balances(uuid) from public;
grant execute on function public.compute_balances(uuid) to authenticated;

create or replace function public.suggest_settlements(p_plan_id uuid)
returns jsonb language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_balances jsonb;
  v_deb_ids uuid[];
  v_deb_amts bigint[];
  v_cred_ids uuid[];
  v_cred_amts bigint[];
  i integer := 1;
  j integer := 1;
  v_amt bigint;
  v_result jsonb := '[]'::jsonb;
begin
  if not public.is_plan_member(p_plan_id) then
    raise exception 'FORBIDDEN';
  end if;
  v_balances := public.compute_balances(p_plan_id);
  if (v_balances ->> 'sum')::bigint <> 0 then
    raise exception 'INVARIANT_VIOLATION: Σ saldo bersih ≠ 0; rekomendasi diblokir';
  end if;

  select array_agg(x.member_id order by x.net asc, x.member_id),
         array_agg(-x.net order by x.net asc, x.member_id)
    into v_deb_ids, v_deb_amts
    from jsonb_to_recordset(v_balances -> 'members') as x(member_id uuid, net bigint)
    where x.net < 0;
  select array_agg(x.member_id order by x.net desc, x.member_id),
         array_agg(x.net order by x.net desc, x.member_id)
    into v_cred_ids, v_cred_amts
    from jsonb_to_recordset(v_balances -> 'members') as x(member_id uuid, net bigint)
    where x.net > 0;

  while i <= coalesce(array_length(v_deb_ids, 1), 0)
        and j <= coalesce(array_length(v_cred_ids, 1), 0) loop
    v_amt := least(v_deb_amts[i], v_cred_amts[j]);
    v_result := v_result || jsonb_build_object(
      'from_member_id', v_deb_ids[i], 'to_member_id', v_cred_ids[j], 'amount', v_amt);
    v_deb_amts[i] := v_deb_amts[i] - v_amt;
    v_cred_amts[j] := v_cred_amts[j] - v_amt;
    if v_deb_amts[i] = 0 then i := i + 1; end if;
    if v_cred_amts[j] = 0 then j := j + 1; end if;
  end loop;

  return jsonb_build_object('transfers', v_result, 'count', jsonb_array_length(v_result));
end;
$$;
revoke execute on function public.suggest_settlements(uuid) from public;
grant execute on function public.suggest_settlements(uuid) to authenticated;