import "server-only";
import { createClient } from "@/lib/supabase/server";
import { avatarPublicUrl } from "@/lib/avatar";
import type {
  BalancesResult,
  ActivityLog,
  Contribution,
  Expense,
  ExpenseSplit,
  Group,
  GroupActivityItem,
  GroupMember,
  GroupPlanSummary,
  Plan,
  PlanBudget,
  PlanMember,
  Profile,
  Settlement,
  SettlementsResult,
} from "@/lib/types";

export async function getCurrentProfile(): Promise<Profile | null> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  const profile = (data as Profile) ?? null;
  if (!profile) return null;
  return { ...profile, avatar_url: avatarPublicUrl(profile.avatar_path) };
}

export async function getUnreadNotificationsCount(): Promise<number> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return 0;
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .is("read_at", null);
  return count ?? 0;
}

export interface MyPlanRow {
  role: string;
  target_amount: number;
  plans: Plan;
}

export async function listMyPlans(): Promise<MyPlanRow[]> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const { data } = await supabase
    .from("plan_members")
    .select("role, target_amount, plans(*)")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("joined_at", { ascending: false });
  return ((data ?? []) as unknown as MyPlanRow[]).filter((r) => r.plans);
}

export interface MyGroupRow {
  role: GroupMember["role"];
  group: Group;
}

export async function listMyGroups(): Promise<MyGroupRow[]> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  const { data } = await supabase
    .from("group_members")
    .select("role, groups(*)")
    .eq("user_id", user.id)
    .is("left_at", null)
    .order("joined_at", { ascending: false });
  return ((data ?? []) as unknown as { role: GroupMember["role"]; groups: Group | null }[])
    .filter((row) => row.groups)
    .map((row) => ({ role: row.role, group: row.groups as Group }));
}

export async function getGroupDetails(groupId: string): Promise<{ group: Group; members: GroupMember[] } | null> {
  const supabase = createClient();
  const { data: groupData } = await supabase.from("groups").select("*").eq("id", groupId).maybeSingle();
  if (!groupData) return null;
  const { data: memberData } = await supabase
    .from("group_members")
    .select("*, profile:profiles(full_name, avatar_path)")
    .eq("group_id", groupId)
    .order("joined_at", { ascending: true });
  const rows = (memberData ?? []) as unknown as (GroupMember & {
    profile?: { full_name: string; avatar_path: string | null };
  })[];
  return {
    group: groupData as Group,
    members: rows.map((member) => ({
      ...member,
      profile: member.profile
        ? { full_name: member.profile.full_name, avatar_url: avatarPublicUrl(member.profile.avatar_path) }
        : undefined,
    })),
  };
}

export async function getGroupPlans(groupId: string): Promise<GroupPlanSummary[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("get_group_plans", { p_group_id: groupId });
  if (error) throw new Error(`Gagal memuat plan grup: ${error.message}`);
  return (data ?? []) as GroupPlanSummary[];
}

export async function getGroupActivity(groupId: string): Promise<GroupActivityItem[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("get_group_activity", { p_group_id: groupId });
  if (error) throw new Error(`Gagal memuat aktivitas grup: ${error.message}`);
  return (data ?? []) as GroupActivityItem[];
}

export async function getPlan(id: string): Promise<Plan | null> {
  const supabase = createClient();
  const { data } = await supabase.from("plans").select("*").eq("id", id).single();
  return (data as Plan) ?? null;
}

export async function getMembers(planId: string): Promise<PlanMember[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("plan_members")
    .select("*, profile:profiles(full_name, avatar_path)")
    .eq("plan_id", planId)
    .order("joined_at", { ascending: true });
  const rows = (data ?? []) as unknown as (PlanMember & {
    profile?: { full_name: string; avatar_path: string | null };
  })[];
  return rows.map((m) => ({
    ...m,
    profile: m.profile
      ? { full_name: m.profile.full_name, avatar_url: avatarPublicUrl(m.profile.avatar_path) }
      : undefined,
  }));
}

export async function getBudgets(planId: string): Promise<PlanBudget[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("plan_budgets")
    .select("*")
    .eq("plan_id", planId)
    .order("sort_order", { ascending: true });
  return (data ?? []) as PlanBudget[];
}

export interface PlanCategory {
  id: string;
  name: string;
  is_active: boolean;
}

export async function getPlanCategories(): Promise<PlanCategory[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("categories")
    .select("id, name, is_active")
    .in("type", ["plan", "both"])
    .order("name");
  return (data ?? []) as PlanCategory[];
}

export async function getExpenseCategories(): Promise<PlanCategory[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, is_active")
    .in("type", ["expense", "both"])
    .order("name");
  if (error) throw new Error(`Gagal memuat kategori pengeluaran: ${error.message}`);
  return (data ?? []) as PlanCategory[];
}

export async function getContributions(planId: string): Promise<Contribution[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("contributions")
    .select("*")
    .eq("plan_id", planId)
    .order("created_at", { ascending: false });
  return (data ?? []) as Contribution[];
}

export async function getExpenses(planId: string): Promise<Expense[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("expenses")
    .select("*")
    .eq("plan_id", planId)
    .is("deleted_at", null)
    .order("spent_at", { ascending: false });
  return (data ?? []) as Expense[];
}

export async function getExpenseSplits(expenseIds: string[]): Promise<ExpenseSplit[]> {
  if (expenseIds.length === 0) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("expense_splits")
    .select("expense_id, member_id, amount")
    .in("expense_id", expenseIds);
  if (error) throw new Error(`Gagal memuat tanggungan pengeluaran: ${error.message}`);
  return (data ?? []) as ExpenseSplit[];
}

export async function getSettlements(planId: string): Promise<Settlement[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("settlements")
    .select("*")
    .eq("plan_id", planId)
    .order("created_at", { ascending: false });
  return (data ?? []) as Settlement[];
}

export async function getActivityLogs(planId: string): Promise<ActivityLog[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("activity_logs")
    .select("*")
    .eq("plan_id", planId)
    .order("created_at", { ascending: false })
    .limit(100);
  return error ? [] : ((data ?? []) as ActivityLog[]);
}

export interface OnboardingState {
  hasPlan: boolean;
  hasInvited: boolean;
  hasContribution: boolean;
  /** Plan pertama (terbaru) untuk tautan langkah undang/setoran. */
  planId: string | null;
}

/**
 * Progres alur awal pengguna: buat plan → undang anggota → setoran pertama.
 * Sumbernya keanggotaan aktif pengguna sendiri; dipakai kartu onboarding.
 */
export async function getOnboardingState(): Promise<OnboardingState> {
  const empty: OnboardingState = { hasPlan: false, hasInvited: false, hasContribution: false, planId: null };
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return empty;

  const { data: mine } = await supabase
    .from("plan_members")
    .select("plan_id, joined_at")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("joined_at", { ascending: false });
  const planIds = (mine ?? []).map((row) => row.plan_id as string);
  if (planIds.length === 0) return empty;

  const [{ data: memberRows }, { data: contributionRows }] = await Promise.all([
    supabase.from("plan_members").select("plan_id").in("plan_id", planIds).eq("status", "active"),
    supabase.from("contributions").select("plan_id").in("plan_id", planIds).limit(1),
  ]);

  const activeCount = new Map<string, number>();
  for (const row of memberRows ?? []) {
    const id = row.plan_id as string;
    activeCount.set(id, (activeCount.get(id) ?? 0) + 1);
  }
  const invitedPlanId = planIds.find((id) => (activeCount.get(id) ?? 0) > 1) ?? null;

  return {
    hasPlan: true,
    hasInvited: invitedPlanId !== null,
    hasContribution: (contributionRows ?? []).length > 0,
    planId: invitedPlanId ?? planIds[0],
  };
}

export async function computeBalances(planId: string): Promise<BalancesResult | null> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("compute_balances", { p_plan_id: planId });
  if (error) return null;
  return data as BalancesResult;
}

export async function suggestSettlements(planId: string): Promise<SettlementsResult | null> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("suggest_settlements", { p_plan_id: planId });
  if (error) return null;
  return data as SettlementsResult;
}