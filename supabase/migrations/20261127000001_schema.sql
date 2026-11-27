-- Barengan — 01_schema: tipe, tabel, constraint, index, trigger dasar
-- PRD v1.2 §9. Semua nominal bigint Rupiah bulat. Ledger append-only.

create extension if not exists pgcrypto with schema extensions;

-- ============ ENUM ============
create type public.system_role as enum ('user', 'admin');
create type public.profile_status as enum ('active', 'suspended');
create type public.group_role as enum ('admin', 'member');
create type public.plan_status as enum ('planning', 'collecting', 'in_progress', 'completed', 'cancelled');
create type public.plan_visibility as enum ('private', 'public');
create type public.plan_role as enum ('owner', 'treasurer', 'member');
create type public.member_status as enum ('active', 'left', 'removed');
create type public.split_method as enum ('equal', 'custom', 'percentage', 'flexible');
create type public.contribution_status as enum ('pending', 'paid', 'rejected');
create type public.payer_type as enum ('fund', 'member');
create type public.settlement_type as enum ('settlement', 'refund');
create type public.settlement_status as enum ('pending', 'paid', 'rejected');

-- ============ TABEL ============

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  avatar_path text,
  system_role public.system_role not null default 'user',
  status public.profile_status not null default 'active',
  timezone text not null default 'Asia/Jakarta',
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null default 'plan' check (type in ('plan', 'expense', 'both')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (name, type)
);

create table public.plan_templates (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete restrict,
  name text not null,
  description text not null default '',
  cover text,
  est_members integer not null default 4 check (est_members > 0),
  est_budget_min bigint not null default 0 check (est_budget_min >= 0),
  est_budget_max bigint not null default 0 check (est_budget_max >= est_budget_min),
  version integer not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.plan_template_items (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.plan_templates (id) on delete cascade,
  name text not null,
  est_amount bigint not null check (est_amount >= 0),
  sort_order integer not null default 0
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  description text not null default '',
  photo text,
  owner_id uuid not null references public.profiles (id) on delete restrict,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete restrict,
  role public.group_role not null default 'member',
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  unique (group_id, user_id)
);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete restrict,
  group_id uuid references public.groups (id) on delete restrict,
  template_id uuid references public.plan_templates (id) on delete restrict,
  category_id uuid references public.categories (id) on delete restrict,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '',
  cover text,
  target_budget bigint not null default 0 check (target_budget >= 0),
  start_date date,
  target_date date,
  status public.plan_status not null default 'planning',
  visibility public.plan_visibility not null default 'private',
  split_method public.split_method not null default 'equal',
  uses_cash_fund boolean not null default true,
  fund_holder_id uuid references public.profiles (id) on delete restrict,
  treasurer_can_edit_budget boolean not null default false,
  max_members integer check (max_members is null or max_members > 0),
  target_version integer not null default 1,
  idempotency_key uuid unique,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (target_date is null or start_date is null or target_date >= start_date),
  check (fund_holder_id is null or uses_cash_fund)
);

create table public.plan_members (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete restrict,
  user_id uuid not null references public.profiles (id) on delete restrict,
  role public.plan_role not null default 'member',
  status public.member_status not null default 'active',
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  target_amount bigint not null default 0 check (target_amount >= 0),
  unique (plan_id, user_id)
);

create table public.plan_budgets (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete restrict,
  category_id uuid references public.categories (id) on delete restrict,
  name text not null check (char_length(name) between 1 and 120),
  est_amount bigint not null check (est_amount >= 0),
  sort_order integer not null default 0
);

create table public.contributions (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete restrict,
  member_id uuid not null references public.plan_members (id) on delete restrict,
  created_by uuid not null references public.profiles (id) on delete restrict,
  amount bigint not null check (amount > 0),
  paid_at date,
  method text,
  proof_path text,
  status public.contribution_status not null default 'pending',
  verified_by uuid references public.profiles (id) on delete restrict,
  verified_at timestamptz,
  reject_reason text,
  self_confirmed boolean not null default false,
  reverses_id uuid references public.contributions (id) on delete restrict,
  idempotency_key uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'rejected' or reject_reason is not null),
  check (status <> 'paid' or verified_by is not null)
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete restrict,
  name text not null check (char_length(name) between 1 and 160),
  description text not null default '',
  amount bigint not null check (amount > 0),
  spent_at date not null default current_date,
  category_id uuid references public.categories (id) on delete restrict,
  budget_item_id uuid references public.plan_budgets (id) on delete restrict,
  payer_type public.payer_type not null,
  payer_member_id uuid references public.plan_members (id) on delete restrict,
  receipt_path text,
  created_by uuid not null references public.profiles (id) on delete restrict,
  deleted_at timestamptz,
  reverses_id uuid references public.expenses (id) on delete restrict,
  idempotency_key uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (payer_type = 'member' and payer_member_id is not null)
    or (payer_type = 'fund' and payer_member_id is null)
  )
);

create table public.expense_splits (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses (id) on delete cascade,
  member_id uuid not null references public.plan_members (id) on delete restrict,
  amount bigint not null check (amount >= 0),
  unique (expense_id, member_id)
);

create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete restrict,
  from_member_id uuid not null references public.plan_members (id) on delete restrict,
  to_member_id uuid not null references public.plan_members (id) on delete restrict,
  created_by uuid not null references public.profiles (id) on delete restrict,
  amount bigint not null check (amount > 0),
  type public.settlement_type not null default 'settlement',
  status public.settlement_status not null default 'pending',
  paid_at date,
  proof_path text,
  confirmed_by uuid references public.profiles (id) on delete restrict,
  confirmed_at timestamptz,
  reject_reason text,
  reverses_id uuid references public.settlements (id) on delete restrict,
  idempotency_key uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (from_member_id <> to_member_id),
  check (status <> 'rejected' or reject_reason is not null),
  check (status <> 'paid' or confirmed_by is not null)
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid references public.plans (id) on delete restrict,
  group_id uuid references public.groups (id) on delete restrict,
  token_hash text not null unique,
  expires_at timestamptz not null,
  max_uses integer check (max_uses is null or max_uses > 0),
  used_count integer not null default 0 check (used_count >= 0),
  revoked_at timestamptz,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  check ((plan_id is null) <> (group_id is null))
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  data jsonb not null default '{}',
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid references public.plans (id) on delete restrict,
  actor_id uuid references public.profiles (id) on delete restrict,
  action text not null,
  entity_type text,
  entity_id uuid,
  old_values jsonb,
  new_values jsonb,
  ip inet,
  user_agent text,
  created_at timestamptz not null default now()
);

create table public.plan_status_history (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete restrict,
  from_status public.plan_status,
  to_status public.plan_status not null,
  actor_id uuid references public.profiles (id) on delete restrict,
  reason text,
  created_at timestamptz not null default now()
);

-- Tabel rate limiting aplikasi (di luar RLS pengguna; hanya lewat RPC definer)
create table public.rate_limits (
  key text primary key,
  hits integer not null default 0,
  window_start timestamptz not null default now()
);

-- ============ INDEX ============
create index idx_plan_members_user on public.plan_members (user_id, status);
create index idx_plan_members_plan on public.plan_members (plan_id, status);
create index idx_group_members_user on public.group_members (user_id) where left_at is null;
create index idx_plans_owner on public.plans (owner_id);
create index idx_plans_group on public.plans (group_id);
create index idx_plan_budgets_plan on public.plan_budgets (plan_id, sort_order);
create index idx_contributions_plan_status on public.contributions (plan_id, status);
create index idx_contributions_member on public.contributions (plan_id, member_id);
create index idx_expenses_plan on public.expenses (plan_id) where deleted_at is null;
create index idx_expense_splits_expense on public.expense_splits (expense_id);
create index idx_expense_splits_member on public.expense_splits (member_id);
create index idx_settlements_plan_status on public.settlements (plan_id, status);
create index idx_settlements_from on public.settlements (from_member_id);
create index idx_settlements_to on public.settlements (to_member_id);
create index idx_invitations_plan on public.invitations (plan_id);
create index idx_invitations_group on public.invitations (group_id);
create index idx_notifications_user on public.notifications (user_id, created_at desc);
create index idx_activity_logs_plan on public.activity_logs (plan_id, created_at desc);
create index idx_status_history_plan on public.plan_status_history (plan_id, created_at);

-- ============ TRIGGER DASAR ============

-- updated_at otomatis
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger trg_categories_updated before update on public.categories
  for each row execute function public.set_updated_at();
create trigger trg_templates_updated before update on public.plan_templates
  for each row execute function public.set_updated_at();
create trigger trg_groups_updated before update on public.groups
  for each row execute function public.set_updated_at();
create trigger trg_plans_updated before update on public.plans
  for each row execute function public.set_updated_at();
create trigger trg_contributions_updated before update on public.contributions
  for each row execute function public.set_updated_at();
create trigger trg_expenses_updated before update on public.expenses
  for each row execute function public.set_updated_at();
create trigger trg_settlements_updated before update on public.settlements
  for each row execute function public.set_updated_at();

-- Profil dibuat otomatis saat register (PRD §9.2)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Ledger append-only: baris terkonfirmasi tidak boleh diubah/dihapus (PRD §8.1, §9.5)
create or replace function public.protect_confirmed_rows()
returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    if old.status in ('paid') then
      raise exception 'CONFIRMED_ROW_IMMUTABLE: transaksi terkonfirmasi tidak dapat dihapus; gunakan reversal';
    end if;
    return old;
  end if;
  if tg_op = 'UPDATE' and old.status = 'paid' then
    raise exception 'CONFIRMED_ROW_IMMUTABLE: transaksi terkonfirmasi tidak dapat diubah; gunakan reversal';
  end if;
  return new;
end;
$$;

create trigger trg_contributions_immutable before update or delete on public.contributions
  for each row execute function public.protect_confirmed_rows();
create trigger trg_settlements_immutable before update or delete on public.settlements
  for each row execute function public.protect_confirmed_rows();

-- expense_splits immutable (koreksi lewat expense pembalik)
create or replace function public.protect_splits()
returns trigger language plpgsql as $$
begin
  raise exception 'SPLITS_IMMUTABLE: tanggungan tidak dapat diubah; gunakan transaksi pembalik';
end;
$$;

create trigger trg_splits_immutable before update or delete on public.expense_splits
  for each row execute function public.protect_splits();

-- activity_logs hanya insert (PRD §9.2)
create or replace function public.protect_activity_logs()
returns trigger language plpgsql as $$
begin
  raise exception 'ACTIVITY_LOG_IMMUTABLE';
end;
$$;

create trigger trg_activity_logs_immutable before update or delete on public.activity_logs
  for each row execute function public.protect_activity_logs();

-- Separation of duties: tidak boleh memverifikasi setoran sendiri (PRD §4.2, §9.5)
create or replace function public.check_contribution_verifier()
returns trigger language plpgsql as $$
declare
  v_submitter uuid;
begin
  if new.status = 'paid' and new.verified_by is not null then
    select pm.user_id into v_submitter from public.plan_members pm where pm.id = new.member_id;
    if new.verified_by = v_submitter and not new.self_confirmed then
      raise exception 'SELF_VERIFICATION: verifikasi wajib oleh pihak lain';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_contribution_verifier before insert or update on public.contributions
  for each row execute function public.check_contribution_verifier();

-- Invarian Σ expense_splits = expenses.amount (deferred, akhir transaksi; PRD §9.2, §9.5)
create or replace function public.check_expense_split_sum()
returns trigger language plpgsql as $$
declare
  v_expense_id uuid;
  v_sum bigint;
  v_amount bigint;
begin
  v_expense_id := coalesce(new.expense_id, old.expense_id);
  select coalesce(sum(es.amount), 0) into v_sum
    from public.expense_splits es where es.expense_id = v_expense_id;
  select e.amount into v_amount from public.expenses e where e.id = v_expense_id;
  if v_amount is not null and v_sum <> v_amount then
    raise exception 'SPLIT_SUM_MISMATCH: Σ tanggungan (%) ≠ nominal pengeluaran (%)', v_sum, v_amount;
  end if;
  return null;
end;
$$;

create constraint trigger trg_split_sum
  after insert or update or delete on public.expense_splits
  deferrable initially deferred
  for each row execute function public.check_expense_split_sum();

create or replace function public.check_expense_amount_split_sum()
returns trigger language plpgsql as $$
declare
  v_sum bigint;
begin
  if new.deleted_at is not null then
    return null;
  end if;
  select coalesce(sum(es.amount), 0) into v_sum
    from public.expense_splits es where es.expense_id = new.id;
  if v_sum <> new.amount then
    raise exception 'SPLIT_SUM_MISMATCH: Σ tanggungan (%) ≠ nominal pengeluaran (%)', v_sum, new.amount;
  end if;
  return null;
end;
$$;

create constraint trigger trg_expense_amount_split_sum
  after insert or update of amount, deleted_at on public.expenses
  deferrable initially deferred
  for each row execute function public.check_expense_amount_split_sum();