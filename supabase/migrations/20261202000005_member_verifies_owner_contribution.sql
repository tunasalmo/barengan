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
  v_owner_id uuid;
begin
  v_uid := public.require_verified_user();
  select * into v_c from public.contributions where id = p_contribution_id;
  if v_c.id is null then raise exception 'CONTRIBUTION_NOT_FOUND'; end if;
  if v_c.status <> 'pending' then raise exception 'ALREADY_PROCESSED'; end if;

  v_role := public.plan_role(v_c.plan_id);
  if v_role is null then raise exception 'INSUFFICIENT_ROLE'; end if;
  if v_c.created_by = v_uid then raise exception 'SELF_VERIFY'; end if;

  select owner_id into v_owner_id from public.plans where id = v_c.plan_id;
  if v_role not in ('owner', 'treasurer') and v_c.created_by <> v_owner_id then
    raise exception 'INSUFFICIENT_ROLE';
  end if;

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
