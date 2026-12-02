-- Group feature core: safe plan summaries, activity feed, and member role management.

create or replace function public.set_group_member_role(
  p_group_id uuid,
  p_user_id uuid,
  p_role text
) returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_owner_id uuid;
  v_member_id uuid;
  v_old_role public.group_role;
begin
  v_uid := public.require_verified_user();
  select g.owner_id into v_owner_id
    from public.groups g where g.id = p_group_id for update;
  if v_owner_id is null then raise exception 'GROUP_NOT_FOUND'; end if;
  if not public.is_group_admin(p_group_id) then raise exception 'FORBIDDEN'; end if;
  if p_role is null or p_role not in ('admin', 'member') then raise exception 'INVALID_ROLE'; end if;
  if p_user_id = v_owner_id then raise exception 'CANNOT_CHANGE_OWNER_ROLE'; end if;

  select gm.id, gm.role into v_member_id, v_old_role
    from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = p_user_id and gm.left_at is null
    for update;
  if v_member_id is null then raise exception 'NOT_A_MEMBER'; end if;
  if v_old_role = p_role::public.group_role then return; end if;

  update public.group_members set role = p_role::public.group_role where id = v_member_id;
  perform public.log_activity(null, 'group_member_role_changed', 'group_member', v_member_id,
    jsonb_build_object('group_id', p_group_id, 'user_id', p_user_id, 'role', v_old_role),
    jsonb_build_object('group_id', p_group_id, 'user_id', p_user_id, 'role', p_role));
end;
$$;
revoke execute on function public.set_group_member_role(uuid, uuid, text) from public;
grant execute on function public.set_group_member_role(uuid, uuid, text) to authenticated;

create or replace function public.get_group_plans(p_group_id uuid)
returns table (
  plan_id uuid,
  name text,
  status public.plan_status,
  target_budget bigint,
  contributed_amount bigint,
  created_at timestamptz,
  start_date date,
  target_date date,
  archived_at timestamptz,
  can_access boolean
) language plpgsql stable security definer
set search_path = public, extensions, pg_temp as $$
begin
  perform public.require_verified_user();
  if not public.is_group_member(p_group_id) then raise exception 'FORBIDDEN'; end if;

  return query
    select p.id, p.name, p.status, p.target_budget,
      coalesce(sum(case when c.reverses_id is null then c.amount else -c.amount end), 0)::bigint,
      p.created_at, p.start_date, p.target_date, p.archived_at,
      exists (
        select 1 from public.plan_members pm
        where pm.plan_id = p.id and pm.user_id = auth.uid() and pm.status = 'active'
      )
    from public.plans p
    left join public.contributions c
      on c.plan_id = p.id and c.status = 'paid'
    where p.group_id = p_group_id
    group by p.id
    order by p.created_at desc;
end;
$$;
revoke execute on function public.get_group_plans(uuid) from public;
grant execute on function public.get_group_plans(uuid) to authenticated;

create or replace function public.get_group_activity(p_group_id uuid)
returns table (
  event_id uuid,
  action text,
  actor_id uuid,
  created_at timestamptz,
  entity_type text
) language plpgsql stable security definer
set search_path = public, extensions, pg_temp as $$
begin
  perform public.require_verified_user();
  if not public.is_group_member(p_group_id) then raise exception 'FORBIDDEN'; end if;

  return query
    select al.id, al.action, al.actor_id, al.created_at, al.entity_type
    from public.activity_logs al
    where al.action = any(array[
      'group_created', 'group_updated', 'group_archived',
      'group_member_joined', 'group_left', 'group_member_removed', 'group_member_role_changed',
      'invitation_created', 'plan_created', 'plan_updated', 'budget_updated', 'targets_updated',
      'status_changed', 'member_joined', 'member_left', 'member_removed', 'ownership_transferred'
    ])
    and (
      (al.entity_type = 'group' and al.entity_id = p_group_id)
      or al.new_values ->> 'group_id' = p_group_id::text
      or exists (
        select 1 from public.plans p
        where p.id = al.plan_id and p.group_id = p_group_id
      )
    )
    order by al.created_at desc
    limit 100;
end;
$$;
revoke execute on function public.get_group_activity(uuid) from public;
grant execute on function public.get_group_activity(uuid) to authenticated;

create or replace function public.prevent_plan_in_archived_group()
returns trigger language plpgsql
set search_path = public, extensions, pg_temp as $$
begin
  if new.group_id is not null and exists (
    select 1 from public.groups g where g.id = new.group_id and g.archived_at is not null
  ) then
    raise exception 'GROUP_ARCHIVED';
  end if;
  return new;
end;
$$;

drop trigger if exists plans_group_not_archived on public.plans;
create trigger plans_group_not_archived
  before insert or update of group_id on public.plans
  for each row execute function public.prevent_plan_in_archived_group();
