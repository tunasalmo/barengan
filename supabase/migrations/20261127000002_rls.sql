-- Barengan — 02_rls: fungsi bantu, Row Level Security, grants
-- PRD v1.2 §9.5: RLS wajib di semua tabel public; tabel tanpa policy = tanpa akses.
-- Fungsi bantu SECURITY DEFINER dengan search_path terkunci agar policy tidak rekursif.

-- ============ FUNGSI BANTU ============

create or replace function public.is_plan_member(p_plan_id uuid)
returns boolean language sql stable security definer
set search_path = public, extensions, pg_temp as $$
  select exists (
    select 1 from public.plan_members pm
    where pm.plan_id = p_plan_id
      and pm.user_id = auth.uid()
      and pm.status = 'active'
  );
$$;

create or replace function public.plan_role(p_plan_id uuid)
returns text language sql stable security definer
set search_path = public, extensions, pg_temp as $$
  select pm.role::text from public.plan_members pm
  where pm.plan_id = p_plan_id
    and pm.user_id = auth.uid()
    and pm.status = 'active'
  limit 1;
$$;

create or replace function public.is_plan_owner(p_plan_id uuid)
returns boolean language sql stable security definer
set search_path = public, extensions, pg_temp as $$
  select public.plan_role(p_plan_id) = 'owner';
$$;

create or replace function public.is_group_member(p_group_id uuid)
returns boolean language sql stable security definer
set search_path = public, extensions, pg_temp as $$
  select exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id
      and gm.user_id = auth.uid()
      and gm.left_at is null
  );
$$;

create or replace function public.is_group_admin(p_group_id uuid)
returns boolean language sql stable security definer
set search_path = public, extensions, pg_temp as $$
  select exists (
    select 1 from public.groups g
    where g.id = p_group_id
      and (g.owner_id = auth.uid() or exists (
        select 1 from public.group_members gm
        where gm.group_id = g.id and gm.user_id = auth.uid()
          and gm.role = 'admin' and gm.left_at is null
      ))
  );
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer
set search_path = public, extensions, pg_temp as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.system_role = 'admin' and p.status = 'active'
  );
$$;

-- Apakah dua pengguna berbagi plan/grup (untuk membaca profil terbatas)
create or replace function public.shares_context(p_other uuid)
returns boolean language sql stable security definer
set search_path = public, extensions, pg_temp as $$
  select exists (
    select 1
    from public.plan_members a
    join public.plan_members b on a.plan_id = b.plan_id
    where a.user_id = auth.uid() and b.user_id = p_other
      and a.status = 'active' and b.status = 'active'
  ) or exists (
    select 1
    from public.group_members a
    join public.group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = p_other
      and a.left_at is null and b.left_at is null
  );
$$;

-- ============ CABUT GRANT DEFAULT ============
-- Supabase memberi grant default luas; mulai dari nol lalu beri selektif.
-- PENTING: revoke harus SEBELUM semua grant di bawah, kalau tidak grant ikut terhapus.

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated, public;

grant execute on function public.is_plan_member(uuid) to authenticated, anon, service_role;
grant execute on function public.plan_role(uuid) to authenticated, anon, service_role;
grant execute on function public.is_plan_owner(uuid) to authenticated, anon, service_role;
grant execute on function public.is_group_member(uuid) to authenticated, anon, service_role;
grant execute on function public.is_group_admin(uuid) to authenticated, anon, service_role;
grant execute on function public.is_admin() to authenticated, anon, service_role;
grant execute on function public.shares_context(uuid) to authenticated, service_role;

-- ============ RLS ============

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.plan_templates enable row level security;
alter table public.plan_template_items enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.plans enable row level security;
alter table public.plan_members enable row level security;
alter table public.plan_budgets enable row level security;
alter table public.contributions enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_splits enable row level security;
alter table public.settlements enable row level security;
alter table public.invitations enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;
alter table public.plan_status_history enable row level security;
alter table public.rate_limits enable row level security;

-- profiles: baca diri sendiri + rekan satu plan/grup; ubah hanya diri sendiri.
-- Kolom system_role/status TIDAK bisa diubah pengguna (grant update kolom di bawah).
create policy profiles_select_self on public.profiles
  for select to authenticated using (id = auth.uid());
create policy profiles_select_context on public.profiles
  for select to authenticated using (public.shares_context(id));
create policy profiles_update_self on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- categories & templates: baca semua pengguna login; Guest hanya yang aktif.
create policy categories_select_auth on public.categories
  for select to authenticated using (true);
create policy categories_select_anon on public.categories
  for select to anon using (is_active);
create policy categories_write_admin on public.categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy templates_select_auth on public.plan_templates
  for select to authenticated using (true);
create policy templates_select_anon on public.plan_templates
  for select to anon using (is_active);
create policy templates_write_admin on public.plan_templates
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy template_items_select_auth on public.plan_template_items
  for select to authenticated using (true);
create policy template_items_select_anon on public.plan_template_items
  for select to anon using (
    exists (select 1 from public.plan_templates t where t.id = template_id and t.is_active)
  );
create policy template_items_write_admin on public.plan_template_items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- groups
create policy groups_select_member on public.groups
  for select to authenticated using (public.is_group_member(id));
create policy groups_insert_self on public.groups
  for insert to authenticated with check (owner_id = auth.uid());
create policy groups_update_admin on public.groups
  for update to authenticated using (public.is_group_admin(id)) with check (public.is_group_admin(id));

create policy group_members_select on public.group_members
  for select to authenticated using (public.is_group_member(group_id) or user_id = auth.uid());
create policy group_members_update on public.group_members
  for update to authenticated
  using (public.is_group_admin(group_id) or user_id = auth.uid())
  with check (public.is_group_admin(group_id) or user_id = auth.uid());
-- insert/delete keanggotaan hanya lewat RPC.

-- plans: baca hanya anggota aktif. Tulis lewat RPC (tidak ada policy insert/update/delete).
create policy plans_select_member on public.plans
  for select to authenticated using (public.is_plan_member(id));

create policy plan_members_select on public.plan_members
  for select to authenticated using (public.is_plan_member(plan_id));

create policy plan_budgets_select on public.plan_budgets
  for select to authenticated using (public.is_plan_member(plan_id));

-- Keuangan: baca anggota; TIDAK ADA policy tulis untuk authenticated (RPC saja, PRD §9.5)
create policy contributions_select on public.contributions
  for select to authenticated using (public.is_plan_member(plan_id));
create policy expenses_select on public.expenses
  for select to authenticated using (public.is_plan_member(plan_id));
create policy expense_splits_select on public.expense_splits
  for select to authenticated using (
    exists (select 1 from public.expenses e where e.id = expense_id and public.is_plan_member(e.plan_id))
  );
create policy settlements_select on public.settlements
  for select to authenticated using (public.is_plan_member(plan_id));

-- invitations: hanya Owner plan / admin grup yang melihat & mengelola (lewat RPC)
create policy invitations_select_manager on public.invitations
  for select to authenticated using (
    (plan_id is not null and public.is_plan_owner(plan_id))
    or (group_id is not null and public.is_group_admin(group_id))
  );

-- notifications: milik sendiri
create policy notifications_select_own on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy notifications_update_own on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- activity_logs: anggota plan terkait; Admin TIDAK punya akses blanket (PRD ADM-04)
create policy activity_logs_select_member on public.activity_logs
  for select to authenticated using (plan_id is not null and public.is_plan_member(plan_id));

create policy status_history_select_member on public.plan_status_history
  for select to authenticated using (public.is_plan_member(plan_id));

-- rate_limits: tanpa policy = tanpa akses langsung; hanya RPC definer.

-- ============ GRANT SELEKTIF ============

grant usage on schema public to anon, authenticated, service_role;

grant select on public.profiles to authenticated;
grant update (full_name, avatar_path, timezone) on public.profiles to authenticated;

grant select on public.categories to authenticated, anon;
grant select on public.plan_templates to authenticated, anon;
grant select on public.plan_template_items to authenticated, anon;
grant insert, update, delete on public.categories to authenticated;
grant insert, update, delete on public.plan_templates to authenticated;
grant insert, update, delete on public.plan_template_items to authenticated;

grant select on public.groups to authenticated;
grant insert on public.groups to authenticated;
grant update (name, description, photo, archived_at) on public.groups to authenticated;

grant select on public.group_members to authenticated;
grant update (role, left_at) on public.group_members to authenticated;

grant select on public.plans to authenticated;
grant select on public.plan_members to authenticated;
grant select on public.plan_budgets to authenticated;
grant select on public.contributions to authenticated;
grant select on public.expenses to authenticated;
grant select on public.expense_splits to authenticated;
grant select on public.settlements to authenticated;
grant select on public.invitations to authenticated;
grant select on public.activity_logs to authenticated;
grant select on public.plan_status_history to authenticated;

grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- service_role tetap punya akses penuh (default Supabase) untuk operasi server terotorisasi.