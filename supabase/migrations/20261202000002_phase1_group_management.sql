-- Phase 1 optional groups: photo storage and archived-group guards.

drop function if exists public.update_group(uuid, text, text);

create or replace function public.update_group(
  p_group_id uuid,
  p_name text,
  p_description text,
  p_photo text default null,
  p_clear_photo boolean default false
) returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_uid uuid;
  v_group public.groups;
  v_photo text;
begin
  v_uid := public.require_verified_user();
  if not public.is_group_admin(p_group_id) then raise exception 'FORBIDDEN'; end if;
  select * into v_group from public.groups where id = p_group_id;
  if v_group.id is null then raise exception 'GROUP_NOT_FOUND'; end if;
  if v_group.archived_at is not null then raise exception 'GROUP_ARCHIVED'; end if;
  if coalesce(trim(p_name), '') = '' or char_length(p_name) > 100 then
    raise exception 'INVALID_NAME';
  end if;
  if p_photo is not null and p_photo not like 'groups/' || p_group_id::text || '/%' then
    raise exception 'INVALID_PHOTO_PATH';
  end if;
  v_photo := case when p_clear_photo then null else coalesce(p_photo, v_group.photo) end;

  update public.groups set name = trim(p_name), description = coalesce(p_description, ''), photo = v_photo
    where id = p_group_id;
  perform public.log_activity(null, 'group_updated', 'group', p_group_id, null,
    jsonb_build_object('name', trim(p_name), 'photo_changed', v_photo is distinct from v_group.photo));
end;
$$;
revoke execute on function public.update_group(uuid, text, text, text, boolean) from public;
grant execute on function public.update_group(uuid, text, text, text, boolean) to authenticated;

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
  if p_group_id is not null then
    if not public.is_group_admin(p_group_id) then raise exception 'FORBIDDEN'; end if;
    if exists (select 1 from public.groups where id = p_group_id and archived_at is not null) then
      raise exception 'GROUP_ARCHIVED';
    end if;
  end if;
  if p_expires_days < 1 or p_expires_days > 30 then
    raise exception 'INVALID_EXPIRY';
  end if;
  if p_max_uses is not null and p_max_uses < 1 then raise exception 'INVALID_MAX_USES'; end if;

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

drop policy if exists group_covers_insert_admin on storage.objects;
create policy group_covers_insert_admin on storage.objects
  for insert to authenticated with check (
    bucket_id = 'covers'
    and (storage.foldername(name))[1] = 'groups'
    and public.is_group_admin(((storage.foldername(name))[2])::uuid)
  );

drop policy if exists group_covers_update_admin on storage.objects;
create policy group_covers_update_admin on storage.objects
  for update to authenticated using (
    bucket_id = 'covers'
    and (storage.foldername(name))[1] = 'groups'
    and public.is_group_admin(((storage.foldername(name))[2])::uuid)
  );

drop policy if exists group_covers_delete_admin on storage.objects;
create policy group_covers_delete_admin on storage.objects
  for delete to authenticated using (
    bucket_id = 'covers'
    and (storage.foldername(name))[1] = 'groups'
    and public.is_group_admin(((storage.foldername(name))[2])::uuid)
  );
