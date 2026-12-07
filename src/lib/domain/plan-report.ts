import type {
  BalancesResult,
  Contribution,
  Expense,
  ExpenseSplit,
  PlanBudget,
  PlanMember,
} from "@/lib/types";

export interface PlanReportData {
  verifiedIncome: number;
  pendingIncome: number;
  totalExpenses: number;
  fundExpenses: number;
  expensesByCategory: { categoryId: string | null; amount: number }[];
  expensesByBudget: { budgetId: string; amount: number }[];
  members: {
    memberId: string;
    targetAmount: number;
    verifiedContributions: number;
    pendingContributions: number;
    personalExpensesPaid: number;
    expenseShare: number;
    contributionDifference: number;
    netBalance: number | null;
  }[];
}

function signedExpense(expense: Expense): number {
  return expense.reverses_id ? -expense.amount : expense.amount;
}

export function buildPlanReport(
  expenses: Expense[],
  contributions: Contribution[],
  splits: ExpenseSplit[],
  budgets: PlanBudget[],
  members: PlanMember[],
  balances: BalancesResult | null,
): PlanReportData {
  const expensesById = new Map(expenses.map((expense) => [expense.id, expense]));
  const categoryTotals = new Map<string | null, number>();
  const budgetTotals = new Map(budgets.map((budget) => [budget.id, 0]));
  const verifiedByMember = new Map<string, number>();
  const pendingByMember = new Map<string, number>();
  const personalExpensesByMember = new Map<string, number>();
  const expenseSharesByMember = new Map<string, number>();
  const netByMember = new Map((balances?.members ?? []).map((member) => [member.member_id, member.net]));

  let verifiedIncome = 0;
  let pendingIncome = 0;
  let totalExpenses = 0;
  let fundExpenses = 0;

  for (const contribution of contributions) {
    if (contribution.status === "paid") {
      const amount = contribution.reverses_id ? -contribution.amount : contribution.amount;
      verifiedIncome += amount;
      verifiedByMember.set(
        contribution.member_id,
        (verifiedByMember.get(contribution.member_id) ?? 0) + amount,
      );
    } else if (contribution.status === "pending") {
      pendingIncome += contribution.amount;
      pendingByMember.set(
        contribution.member_id,
        (pendingByMember.get(contribution.member_id) ?? 0) + contribution.amount,
      );
    }
  }

  for (const expense of expenses) {
    const amount = signedExpense(expense);
    totalExpenses += amount;
    if (expense.payer_type === "fund") fundExpenses += amount;
    if (expense.payer_type === "member" && expense.payer_member_id) {
      personalExpensesByMember.set(
        expense.payer_member_id,
        (personalExpensesByMember.get(expense.payer_member_id) ?? 0) + amount,
      );
    }

    const original = expense.reverses_id ? expensesById.get(expense.reverses_id) : undefined;
    const categoryId = expense.category_id ?? original?.category_id ?? null;
    categoryTotals.set(categoryId, (categoryTotals.get(categoryId) ?? 0) + amount);

    const budgetId = expense.budget_item_id ?? original?.budget_item_id ?? null;
    if (budgetId && budgetTotals.has(budgetId)) {
      budgetTotals.set(budgetId, (budgetTotals.get(budgetId) ?? 0) + amount);
    }
  }

  for (const split of splits) {
    const expense = expensesById.get(split.expense_id);
    if (!expense) continue;
    const amount = expense.reverses_id ? -split.amount : split.amount;
    expenseSharesByMember.set(
      split.member_id,
      (expenseSharesByMember.get(split.member_id) ?? 0) + amount,
    );
  }

  return {
    verifiedIncome,
    pendingIncome,
    totalExpenses,
    fundExpenses,
    expensesByCategory: [...categoryTotals].map(([categoryId, amount]) => ({ categoryId, amount }))
      .sort((a, b) => b.amount - a.amount),
    expensesByBudget: [...budgetTotals].map(([budgetId, amount]) => ({ budgetId, amount })),
    members: members.map((member) => {
      const verifiedContributions = verifiedByMember.get(member.id) ?? 0;
      return {
        memberId: member.id,
        targetAmount: member.target_amount,
        verifiedContributions,
        pendingContributions: pendingByMember.get(member.id) ?? 0,
        personalExpensesPaid: personalExpensesByMember.get(member.id) ?? 0,
        expenseShare: expenseSharesByMember.get(member.id) ?? 0,
        contributionDifference: member.target_amount - verifiedContributions,
        netBalance: netByMember.get(member.id) ?? null,
      };
    }),
  };
}
