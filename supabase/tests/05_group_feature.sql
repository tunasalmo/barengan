-- Barengan — group overview and member-role RPCs.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role, created_at, updated_at) values
  ('11111111-1111-1111-1111-111111111111', 'group-owner@test.local', now(), '{"full_name":"Pemilik"}', 'authenticated', 'authenticated', now(), now()),
  ('22222222-2222-2222-2222-222222222222', 'group-member@test.local', now(), '{"full_name":"Anggota"}', 'authenticated', 'authenticated', now(), now()),
  ('33333333-3333-3333-3333-333333333333', 'group-outsider@test.local', now(), '{"full_name":"Luar"}', 'authenticated', 'authenticated', now(), now());

insert into public.groups (id, name, owner_id)
values ('dddddddd-0000-0000-0000-000000000001', 'Grup Uji', '11111111-1111-1111-1111-111111111111');
insert into public.group_members (group_id, user_id, role) values
  ('dddddddd-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'admin'),
  ('dddddddd-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'member');
insert into public.plans (id, owner_id, group_id, name, target_budget, status)
values (
  'aaaaaaaa-0000-0000-0000-000000000005',
  '11111111-1111-1111-1111-111111111111',
  'dddddddd-0000-0000-0000-000000000001',
  'Plan Grup Uji',
  900000,
  'planning'
);
insert into public.plan_members (plan_id, user_id, role, target_amount)
values (
  'aaaaaaaa-0000-0000-0000-000000000005',
  '11111111-1111-1111-1111-111111111111',
  'owner',
  900000
);
insert into public.activity_logs (actor_id, action, entity_type, entity_id, new_values)
values (
  '11111111-1111-1111-1111-111111111111',
  'group_member_joined',
  'group_member',
  null,
  jsonb_build_object('group_id', 'dddddddd-0000-0000-0000-000000000001', 'user_id', '22222222-2222-2222-2222-222222222222')
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is(
  (select count(*) from public.get_group_plans('dddddddd-0000-0000-0000-000000000001')),
  1::bigint,
  'group member can see summaries for all plans in the group'
);
select is(
  (select can_access from public.get_group_plans('dddddddd-0000-0000-0000-000000000001') limit 1),
  false,
  'group membership alone does not grant plan detail access'
);
select ok(
  exists(select 1 from public.get_group_activity('dddddddd-0000-0000-0000-000000000001') where action = 'group_member_joined'),
  'group member can see group activity'
);
select throws_matching(
  $$ update public.group_members set role = 'admin'
     where group_id = 'dddddddd-0000-0000-0000-000000000001'
       and user_id = '22222222-2222-2222-2222-222222222222' $$,
  'permission denied',
  'group members cannot change their own roles directly'
);
reset role; reset request.jwt.claims;
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select throws_matching(
  $$ select * from public.get_group_plans('dddddddd-0000-0000-0000-000000000001') $$,
  'FORBIDDEN',
  'non-member cannot read group plan summaries'
);
select throws_matching(
  $$ select * from public.get_group_activity('dddddddd-0000-0000-0000-000000000001') $$,
  'FORBIDDEN',
  'non-member cannot read group activity'
);
reset role; reset request.jwt.claims;

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select public.set_group_member_role(
  'dddddddd-0000-0000-0000-000000000001',
  '22222222-2222-2222-2222-222222222222',
  'admin'
);
select is(
  (select role::text from public.group_members
    where group_id = 'dddddddd-0000-0000-0000-000000000001'
      and user_id = '22222222-2222-2222-2222-222222222222'),
  'admin',
  'group admin can change an active member role'
);
select throws_matching(
  $$ select public.set_group_member_role(
    'dddddddd-0000-0000-0000-000000000001',
    '11111111-1111-1111-1111-111111111111',
    'member'
  ) $$,
  'CANNOT_CHANGE_OWNER_ROLE',
  'group owner role cannot be changed'
);
select public.archive_group('dddddddd-0000-0000-0000-000000000001');
reset role; reset request.jwt.claims;
select throws_matching(
  $$ insert into public.plans (owner_id, group_id, name, target_budget)
    values ('11111111-1111-1111-1111-111111111111',
      'dddddddd-0000-0000-0000-000000000001', 'Plan setelah arsip', 100000) $$,
  'GROUP_ARCHIVED',
  'archived groups cannot receive new plans'
);

select * from finish();
rollback;
