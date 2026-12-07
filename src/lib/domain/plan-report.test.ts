import { describe, expect, it } from "vitest";
import { buildPlanReport } from "@/lib/domain/plan-report";
import type { Contribution, Expense, PlanBudget, PlanMember } from "@/lib/types";

const expenses: Expense[] = [
  {
    id: "expense-1",
    plan_id: "plan-1",
    category_id: "category-food",
    budget_item_id: "budget-food",
    created_by: "user-1",
    name: "Makan",
    description: null,
    amount: 100,
    spent_at: "2026-12-01",
    payer_type: "fund",
    payer_member_id: null,
    receipt_path: null,
    deleted_at: null,
    reverses_id: null,
    created_at: "2026-12-01T00:00:00Z",
  },
  {
    id: "expense-2",
    plan_id: "plan-1",
    category_id: null,
    budget_item_id: null,
    created_by: "user-1",
    name: "Koreksi makan",
    description: null,
    amount: 20,
    spent_at: "2026-12-01",
    payer_type: "fund",
    payer_member_id: null,
    receipt_path: null,
    deleted_at: null,
    reverses_id: "expense-1",
    created_at: "2026-12-01T00:00:00Z",
  },
];

const contributions: Contribution[] = [
  {
    id: "contribution-paid",
    plan_id: "plan-1",
    member_id: "member-1",
    created_by: "user-1",
    amount: 80,
    paid_at: null,
    method: null,
    note: null,
    proof_path: null,
    status: "paid",
    verified_by: "user-2",
    verified_at: null,
    reject_reason: null,
    self_confirmed: false,
    reverses_id: null,
    created_at: "2026-12-01T00:00:00Z",
  },
  {
    id: "contribution-pending",
    plan_id: "plan-1",
    member_id: "member-1",
    created_by: "user-1",
    amount: 30,
    paid_at: null,
    method: null,
    note: null,
    proof_path: null,
    status: "pending",
    verified_by: null,
    verified_at: null,
    reject_reason: null,
    self_confirmed: false,
    reverses_id: null,
    created_at: "2026-12-01T00:00:00Z",
  },
];

const members: PlanMember[] = [
  {
    id: "member-1",
    plan_id: "plan-1",
    user_id: "user-1",
    role: "owner",
    status: "active",
    target_amount: 100,
    joined_at: "2026-12-01T00:00:00Z",
  },
];

const budgets: PlanBudget[] = [
  { id: "budget-food", plan_id: "plan-1", category_id: "category-food", name: "Makan", est_amount: 150, sort_order: 0 },
];

describe("buildPlanReport", () => {
  it("counts only verified contributions and nets reversals in the original category and budget", () => {
    const report = buildPlanReport(expenses, contributions, [
      { expense_id: "expense-1", member_id: "member-1", amount: 100 },
      { expense_id: "expense-2", member_id: "member-1", amount: 20 },
    ], budgets, members, null);

    expect(report.verifiedIncome).toBe(80);
    expect(report.pendingIncome).toBe(30);
    expect(report.totalExpenses).toBe(80);
    expect(report.fundExpenses).toBe(80);
    expect(report.expensesByCategory).toEqual([{ categoryId: "category-food", amount: 80 }]);
    expect(report.expensesByBudget).toEqual([{ budgetId: "budget-food", amount: 80 }]);
    expect(report.members[0]).toMatchObject({
      verifiedContributions: 80,
      pendingContributions: 30,
      expenseShare: 80,
      contributionDifference: 20,
    });
  });

  it("keeps expenses paid by a member separate from the shared fund and shows settlement balance", () => {
    const personalExpense = { ...expenses[0], payer_type: "member" as const, payer_member_id: "member-1" };
    const report = buildPlanReport(
      [personalExpense],
      [],
      [{ expense_id: personalExpense.id, member_id: "member-1", amount: personalExpense.amount }],
      budgets,
      members,
      { members: [{
        member_id: "member-1",
        user_id: "user-1",
        full_name: "A",
        role: "owner",
        status: "active",
        net: 40,
      }], fund_remaining: 0, sum: 0 },
    );

    expect(report.fundExpenses).toBe(0);
    expect(report.members[0].personalExpensesPaid).toBe(100);
    expect(report.members[0].netBalance).toBe(40);
  });
});
