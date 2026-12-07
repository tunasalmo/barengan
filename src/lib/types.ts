// Tipe domain — cermin skema Supabase (PRD v1.2 §9). Nominal = integer Rupiah.

export type SystemRole = "user" | "admin";
export type ProfileStatus = "active" | "suspended";
export type GroupRole = "admin" | "member";
export interface Group {
  id: string;
  name: string;
  description: string;
  photo: string | null;
  owner_id: string;
  archived_at: string | null;
  created_at: string;
}
export interface GroupMember {
  id: string;
  group_id: string;
  user_id: string;
  role: GroupRole;
  joined_at: string;
  left_at: string | null;
  profile?: Pick<Profile, "full_name" | "avatar_url">;
}
export interface GroupPlanSummary {
  plan_id: string;
  name: string;
  status: PlanStatus;
  target_budget: number;
  contributed_amount: number;
  created_at: string;
  start_date: string | null;
  target_date: string | null;
  archived_at: string | null;
  can_access: boolean;
}
export interface GroupActivityItem {
  event_id: string;
  action: string;
  actor_id: string | null;
  created_at: string;
  entity_type: string | null;
}
export type PlanStatus = "planning" | "collecting" | "in_progress" | "completed" | "cancelled";
export type PlanVisibility = "private" | "public";
export type PlanRole = "owner" | "treasurer" | "member";
export type MemberStatus = "active" | "left" | "removed";
export type SplitMethod = "equal" | "custom" | "percentage" | "flexible";
export type ContributionStatus = "pending" | "paid" | "rejected";
export type PayerType = "fund" | "member";
export type SettlementType = "settlement" | "refund";
export type SettlementStatus = "pending" | "paid" | "rejected";

export interface Profile {
  id: string;
  full_name: string;
  avatar_path: string | null;
  avatar_url?: string | null;
  system_role: SystemRole;
  status: ProfileStatus;
  timezone?: string;
  created_at?: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  data: Record<string, unknown>;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

export interface Plan {
  id: string;
  owner_id: string;
  group_id: string | null;
  template_id: string | null;
  category_id: string | null;
  name: string;
  description: string | null;
  cover: string | null;
  start_date: string | null;
  target_date: string | null;
  status: PlanStatus;
  visibility: PlanVisibility;
  target_budget: number;
  split_method: SplitMethod;
  uses_cash_fund: boolean;
  fund_holder_id: string | null;
  treasurer_can_edit_budget: boolean;
  max_members: number | null;
  target_version: number;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlanMember {
  id: string;
  plan_id: string;
  user_id: string;
  role: PlanRole;
  status: MemberStatus;
  target_amount: number;
  percentage?: number | null;
  joined_at: string;
  profile?: Pick<Profile, "full_name" | "avatar_url">;
}

export interface PlanBudget {
  id: string;
  plan_id: string;
  category_id: string | null;
  name: string;
  est_amount: number;
  sort_order: number;
}

export interface Contribution {
  id: string;
  plan_id: string;
  member_id: string;
  created_by: string | null;
  amount: number;
  paid_at: string | null;
  method: string | null;
  note: string | null;
  proof_path: string | null;
  status: ContributionStatus;
  verified_by: string | null;
  verified_at: string | null;
  reject_reason: string | null;
  self_confirmed: boolean;
  reverses_id: string | null;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  plan_id: string | null;
  actor_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  created_at: string;
}

export interface Expense {
  id: string;
  plan_id: string;
  category_id: string | null;
  budget_item_id: string | null;
  created_by: string | null;
  name: string;
  description: string | null;
  amount: number;
  spent_at: string;
  payer_type: PayerType;
  payer_member_id: string | null;
  receipt_path: string | null;
  deleted_at: string | null;
  reverses_id: string | null;
  created_at: string;
}

export interface ExpenseSplit {
  expense_id: string;
  member_id: string;
  amount: number;
}

export interface Settlement {
  id: string;
  plan_id: string;
  from_member_id: string;
  to_member_id: string;
  created_by: string | null;
  amount: number;
  type: SettlementType;
  status: SettlementStatus;
  paid_at: string | null;
  proof_path: string | null;
  confirmed_by: string | null;
  confirmed_at: string | null;
  reject_reason: string | null;
  reverses_id: string | null;
  created_at: string;
}

// ---- Hasil RPC ----
export interface BalanceMember {
  member_id: string;
  user_id: string;
  full_name: string;
  role: PlanRole;
  status: MemberStatus;
  net: number;
}
export interface BalancesResult {
  members: BalanceMember[];
  fund_remaining: number;
  sum: number;
}
export interface SuggestedTransfer {
  from_member_id: string;
  to_member_id: string;
  amount: number;
}
export interface SettlementsResult {
  transfers: SuggestedTransfer[];
  count: number;
}
export interface BudgetItemInput {
  id?: string;
  name: string;
  est_amount: number;
}

export const PLAN_STATUS_LABEL: Record<PlanStatus, string> = {
  planning: "Perencanaan",
  collecting: "Pengumpulan Dana",
  in_progress: "Berjalan",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};
export const SPLIT_LABEL: Record<SplitMethod, string> = {
  equal: "Bagi Rata",
  custom: "Nominal Custom",
  percentage: "Persentase",
  flexible: "Fleksibel",
};
export const PLAN_ROLE_LABEL: Record<PlanRole, string> = {
  owner: "Pemilik",
  treasurer: "Bendahara",
  member: "Anggota",
};