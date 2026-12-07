import { Amount } from "@/components/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { PlanReportData } from "@/lib/domain/plan-report";
import type { PlanBudget, PlanMember } from "@/lib/types";
import type { PlanCategory } from "@/lib/data";

export function PlanReport({
  report,
  budgets,
  members,
  categories,
  targetBudget,
  fundRemaining,
}: {
  report: PlanReportData;
  budgets: PlanBudget[];
  members: PlanMember[];
  categories: PlanCategory[];
  targetBudget: number;
  fundRemaining: number | null;
}) {
  const categoryName = (categoryId: string | null) =>
    categoryId ? categories.find((category) => category.id === categoryId)?.name ?? "Kategori dihapus" : "Tanpa kategori";
  const memberName = (memberId: string) => {
    const member = members.find((item) => item.id === memberId);
    const name = member?.profile?.full_name ?? "Anggota";
    if (member?.status === "left") return `${name} (keluar)`;
    if (member?.status === "removed") return `${name} (dikeluarkan)`;
    return name;
  };
  const totalPositiveCategoryExpenses = report.expensesByCategory.reduce(
    (total, item) => total + Math.max(item.amount, 0),
    0,
  );
  const budgetUsage = targetBudget > 0 ? (report.totalExpenses / targetBudget) * 100 : null;
  const normalizedBudgetUsage = budgetUsage === null ? 0 : Math.min(100, Math.max(0, budgetUsage));
  const hasTransactions = report.verifiedIncome !== 0 || report.totalExpenses !== 0 || report.pendingIncome !== 0;

  return (
    <div className="flex flex-col gap-4">
      {!hasTransactions ? (
        <p className="rounded-lg border border-line bg-surface px-4 py-3 text-sm text-ink-soft">
          Belum ada transaksi untuk diringkas. Setoran yang menunggu verifikasi belum dihitung sebagai pemasukan.
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-ink-soft">Pemasukan terverifikasi</p>
          <Amount value={report.verifiedIncome} className="mt-1 block text-lg font-bold text-ink" />
          <p className="mt-1 text-xs text-ink-soft">Dari setoran anggota, setelah koreksi</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-ink-soft">Total pengeluaran tercatat</p>
          <Amount value={report.totalExpenses} className="mt-1 block text-lg font-bold text-ink" />
          <p className="mt-1 text-xs text-ink-soft">Kas bersama dan pembayaran pribadi</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-ink-soft">Pengeluaran dari kas bersama</p>
          <Amount value={report.fundExpenses} className="mt-1 block text-lg font-bold text-ink" />
          <p className="mt-1 text-xs text-ink-soft">Nilai bersih setelah koreksi</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-ink-soft">Sisa kas bersama</p>
          {fundRemaining === null ? (
            <p className="mt-1 text-sm font-semibold text-ink-soft">Belum bisa dihitung</p>
          ) : (
            <Amount value={fundRemaining} className="mt-1 block text-lg font-bold text-ink" />
          )}
          <p className="mt-1 text-xs text-ink-soft">Mengikuti saldo terkonfirmasi plan</p>
        </Card>
      </div>

      {report.pendingIncome > 0 ? (
        <p className="rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning">
          Setoran menunggu verifikasi: <Amount value={report.pendingIncome} className="font-semibold" />. Nilai ini belum masuk ke pemasukan maupun saldo.
        </p>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Pengeluaran per kategori</CardTitle>
            <p className="text-xs text-ink-soft">
              Pemasukan berasal dari setoran dan tidak memiliki kategori. Koreksi mengurangi kategori transaksi asal.
            </p>
          </CardHeader>
          <CardContent>
            {report.expensesByCategory.length === 0 ? (
              <p className="text-sm text-ink-soft">Belum ada pengeluaran yang dapat dikelompokkan.</p>
            ) : (
              <ul className="flex flex-col gap-4">
                {report.expensesByCategory.map(({ categoryId, amount }) => {
                  const percentage = totalPositiveCategoryExpenses > 0
                    ? (Math.max(amount, 0) / totalPositiveCategoryExpenses) * 100
                    : 0;
                  return (
                    <li key={categoryId ?? "uncategorized"}>
                      <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                        <span className="truncate font-medium text-ink">{categoryName(categoryId)}</span>
                        <Amount value={amount} className={amount < 0 ? "shrink-0 text-danger" : "shrink-0 text-ink"} />
                      </div>
                      <div
                        role="progressbar"
                        aria-label={`Proporsi pengeluaran kategori ${categoryName(categoryId)}`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(percentage)}
                        className="h-2 overflow-hidden rounded-full bg-line"
                      >
                        <div className="h-full rounded-full bg-primary-dark" style={{ width: `${percentage}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Penggunaan anggaran</CardTitle>
            <p className="text-xs text-ink-soft">Perbandingan pengeluaran bersih dengan target budget plan.</p>
          </CardHeader>
          <CardContent>
            {budgetUsage === null ? (
              <p className="text-sm text-ink-soft">Target budget belum diatur.</p>
            ) : (
              <div className="mb-4 flex flex-col items-center gap-2">
                <div
                  role="img"
                  aria-label={`Penggunaan anggaran ${budgetUsage.toFixed(0)} persen`}
                  className="size-36 rounded-full p-3"
                  style={{
                    background: `conic-gradient(${budgetUsage > 100 ? "#EF4444" : "#15803D"} ${normalizedBudgetUsage}%, #E2E8F0 ${normalizedBudgetUsage}% 100%)`,
                  }}
                >
                  <div className="flex size-full flex-col items-center justify-center rounded-full bg-surface">
                    <span className={`text-2xl font-bold tabular-nums ${budgetUsage > 100 ? "text-danger" : "text-ink"}`}>
                      {budgetUsage.toFixed(0)}%
                    </span>
                    <span className="text-xs text-ink-soft">terpakai</span>
                  </div>
                </div>
                <p className="text-center text-sm text-ink-soft">
                  <Amount value={report.totalExpenses} /> dari target <Amount value={targetBudget} />
                </p>
              </div>
            )}
            {budgets.length === 0 ? (
              <p className="text-sm text-ink-soft">Belum ada rincian item budget.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {budgets.map((budget) => {
                  const spent = report.expensesByBudget.find((item) => item.budgetId === budget.id)?.amount ?? 0;
                  return (
                    <li key={budget.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span className="min-w-0 truncate text-ink">{budget.name}</span>
                      <span className="shrink-0 text-right text-ink-soft">
                        <Amount value={spent} /> / <Amount value={budget.est_amount} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Pergerakan saldo anggota</CardTitle>
          <p className="text-xs text-ink-soft">
            Saldo akhir berasal langsung dari perhitungan plan; positif berarti menerima dan negatif berarti membayar.
          </p>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-soft">
                  <th className="py-2 pr-3 font-medium">Anggota</th>
                  <th className="py-2 pr-3 text-right font-medium">Setoran</th>
                  <th className="py-2 pr-3 text-right font-medium">Status target</th>
                  <th className="py-2 pr-3 text-right font-medium">Dibayar pribadi</th>
                  <th className="py-2 pr-3 text-right font-medium">Tanggungan</th>
                  <th className="py-2 text-right font-medium">Saldo akhir</th>
                </tr>
              </thead>
              <tbody>
                {report.members.map((memberReport) => {
                  const member = members.find((item) => item.id === memberReport.memberId);
                  const targetStatus = memberReport.targetAmount <= 0
                    ? "Target belum diatur"
                    : memberReport.contributionDifference > 0
                      ? <>Kurang <Amount value={memberReport.contributionDifference} /></>
                      : memberReport.contributionDifference < 0
                        ? <>Lebih <Amount value={Math.abs(memberReport.contributionDifference)} /></>
                        : "Target tercapai";
                  const net = memberReport.netBalance;
                  return (
                    <tr key={memberReport.memberId} className="border-b border-line last:border-0">
                      <td className="py-2 pr-3 font-medium text-ink">
                        {memberName(memberReport.memberId)}
                        {member && member.status !== "active" ? <span className="sr-only">, status tidak aktif</span> : null}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums text-ink-soft">
                        <Amount value={memberReport.verifiedContributions} />
                        {memberReport.pendingContributions > 0 ? (
                          <span className="block text-xs text-warning">
                            + <Amount value={memberReport.pendingContributions} /> menunggu
                          </span>
                        ) : null}
                      </td>
                      <td className="py-2 pr-3 text-right text-ink-soft">{targetStatus}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-ink-soft"><Amount value={memberReport.personalExpensesPaid} /></td>
                      <td className="py-2 pr-3 text-right tabular-nums text-ink-soft"><Amount value={memberReport.expenseShare} /></td>
                      <td className={`py-2 text-right font-semibold tabular-nums ${net === null ? "text-ink-soft" : net < 0 ? "text-danger" : "text-ink"}`}>
                        {net === null ? "Tidak tersedia" : <Amount value={net} signed />}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {report.members.length > 0 ? null : (
                <tbody>
                  <tr><td colSpan={6} className="py-3 text-center text-sm text-ink-soft">Belum ada anggota.</td></tr>
                </tbody>
              )}
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
