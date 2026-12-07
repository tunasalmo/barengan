import { notFound } from "next/navigation";
import { ArrowRight, ChevronDown, Wallet } from "lucide-react";
import { ContributionDialog } from "@/components/plans/contribution-dialog";
import { BudgetItemsDialog } from "@/components/plans/budget-items-dialog";
import { ExpenseDialog } from "@/components/plans/expense-dialog";
import { InviteButton } from "@/components/plans/invite-button";
import { MemberActions } from "@/components/plans/member-actions";
import { ConfirmSettlementButtons } from "@/components/plans/confirm-settlement";
import { LeavePlanButton } from "@/components/plans/leave-plan";
import { SettlementDialog } from "@/components/plans/settlement-dialog";
import { PlanSettingsSidebar } from "@/components/plans/plan-settings-sidebar";
import { StatusControl } from "@/components/plans/status-control";
import { VerifyButtons } from "@/components/plans/verify-buttons";
import { ProofButton } from "@/components/plans/proof-button";
import { ReverseTransactionButton } from "@/components/plans/reverse-transaction-button";
import { PlanReport } from "@/components/plans/plan-report";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { planRealtimeSpec } from "@/lib/realtime";
import { Amount } from "@/components/money";
import { PlanStatusBadge } from "@/components/status-badge";
import { ContributionStatusBadge, MemberStatusBadge, SettlementStatusBadge } from "@/components/status-badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  computeBalances, getActivityLogs, getCurrentProfile, getPlan, getBudgets, getContributions, getExpenseSplits, getPlanCategories,
  getExpenseCategories, getExpenses, getMembers, getSettlements, suggestSettlements,
} from "@/lib/data";
import { getContributionProgress } from "@/lib/domain/money";
import { buildPlanReport } from "@/lib/domain/plan-report";
import { formatDate, initials } from "@/lib/utils";
import { PLAN_ROLE_LABEL, SPLIT_LABEL, type PlanMember } from "@/lib/types";

export default async function PlanDetailPage({ params }: { params: { id: string } }) {
  const plan = await getPlan(params.id);
  if (!plan) notFound();

  const [profile, membersRaw, budgets, contributions, expenses, settlements, balances, suggestionsResult, activityLogs, categories, expenseCategories] =
    await Promise.all([
      getCurrentProfile(),
      getMembers(params.id),
      getBudgets(params.id),
      getContributions(params.id),
      getExpenses(params.id),
      getSettlements(params.id),
      computeBalances(params.id),
      suggestSettlements(params.id),
      getActivityLogs(params.id),
      getPlanCategories(),
      getExpenseCategories(),
    ]);
  const expenseSplits = await getExpenseSplits(expenses.map((expense) => expense.id));

  const members = membersRaw as PlanMember[];
  const report = buildPlanReport(expenses, contributions, expenseSplits, budgets, members, balances);
  const suggestions = suggestionsResult?.transfers ?? [];
  const suggestionTotal = suggestions.reduce((total, transfer) => total + transfer.amount, 0);
  const pendingSettlements = settlements.filter((settlement) => settlement.type === "settlement" && settlement.status === "pending").length;
  const active = members.filter((m) => m.status === "active");
  const activeBalances = balances?.members.filter((member) => member.status === "active") ?? [];
  const myMember = active.find((m) => m.user_id === profile?.id);
  const isOwner = myMember?.role === "owner";
  const isManager = isOwner || myMember?.role === "treasurer";
  const canEditBudget = (isOwner || (myMember?.role === "treasurer" && plan.treasurer_can_edit_budget))
    && plan.status !== "completed" && plan.status !== "cancelled";
  const canCorrectTransactions = isManager && plan.status !== "completed" && plan.status !== "cancelled";
  const nameOf = (memberId: string) => members.find((m) => m.id === memberId)?.profile?.full_name ?? "Anggota";
  const historyNameOf = (memberId: string) => {
    const member = members.find((m) => m.id === memberId);
    if (!member) return "Anggota";
    const suffix = member.status === "left" ? " (keluar)" : member.status === "removed" ? " (dikeluarkan)" : "";
    return `${member.profile?.full_name ?? "Anggota"}${suffix}`;
  };
  const fundHolder = active.find((m) => m.user_id === plan.fund_holder_id);
  const targetOf = (memberId: string) => members.find((m) => m.id === memberId)?.target_amount ?? 0;
  const paidOf = (memberId: string) =>
    contributions
      .filter((c) => c.member_id === memberId && c.status === "paid")
      .reduce((a, c) => a + (c.reverses_id ? -c.amount : c.amount), 0);
  const activityLabel = (action: string) => ({
    plan_created: "Plan dibuat",
    contribution_recorded: "Setoran dicatat",
    contribution_verified: "Setoran dikonfirmasi",
    contribution_rejected: "Setoran ditolak",
    expense_recorded: "Pengeluaran dicatat",
    settlement_recorded: "Transfer dicatat",
    settlement_confirmed: "Transfer dikonfirmasi",
    settlement_rejected: "Transfer ditolak",
    contribution_reversed: "Setoran dikoreksi",
    expense_reversed: "Pengeluaran dikoreksi",
    settlement_reversed: "Transfer dikoreksi",
    status_changed: "Status plan diubah",
    budget_updated: "Budget diperbarui",
    targets_updated: "Target anggota diperbarui",
    ownership_transferred: "Kepemilikan dipindahkan",
    member_joined: "Anggota bergabung",
    member_left: "Anggota keluar",
    member_removed: "Anggota dikeluarkan",
    join_code_rotated: "Kode gabung diperbarui",
  } as Record<string, string>)[action] ?? action.replaceAll("_", " ");
  const actorName = (actorId: string | null) =>
    members.find((member) => member.user_id === actorId)?.profile?.full_name ?? "Anggota";
  const reversibleContributions = new Set(contributions.flatMap((row) => row.reverses_id ? [row.reverses_id] : []));
  const reversibleExpenses = new Set(expenses.flatMap((row) => row.reverses_id ? [row.reverses_id] : []));
  const reversibleSettlements = new Set(settlements.flatMap((row) => row.reverses_id ? [row.reverses_id] : []));

  return (
    <div className="flex flex-col gap-6">
      <RealtimeRefresh key={plan.id} spec={planRealtimeSpec(plan.id)} />
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="break-words text-2xl font-bold tracking-tight text-ink">{plan.name}</h1>
              <PlanStatusBadge status={plan.status} />
            </div>
            <p className="mt-1 text-sm text-ink-soft">
              {SPLIT_LABEL[plan.split_method]}
              {plan.start_date ? ` · ${formatDate(plan.start_date)}` : ""}
              {plan.target_date ? ` – ${formatDate(plan.target_date)}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {isManager ? <InviteButton planId={plan.id} /> : null}
            {isOwner ? <StatusControl planId={plan.id} status={plan.status} /> : null}
            <PlanSettingsSidebar
              plan={plan}
              members={active}
              categories={categories}
              canEdit={isOwner && plan.status !== "completed" && plan.status !== "cancelled"}
              canManageJoinCode={canCorrectTransactions}
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="p-5">
            <p className="text-xs text-ink-soft">Target budget</p>
            <Amount value={plan.target_budget} className="mt-1 block text-xl font-bold text-ink" />
          </Card>
          <Card className="p-5">
            <p className="text-xs text-ink-soft">Anggota aktif</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-ink">{active.length}</p>
          </Card>
          <Card className="p-5">
            <p className="text-xs text-ink-soft">Pemegang dana</p>
            <p className="mt-1 truncate text-xl font-bold text-ink">{fundHolder?.profile?.full_name ?? "—"}</p>
          </Card>
        </div>
      </div>

      <Tabs defaultValue="saldo">
        <TabsList>
          <TabsTrigger value="saldo">Saldo</TabsTrigger>
          <TabsTrigger value="kontribusi">Kontribusi</TabsTrigger>
          <TabsTrigger value="pengeluaran">Pengeluaran</TabsTrigger>
          <TabsTrigger value="budget">Budget</TabsTrigger>
          <TabsTrigger value="laporan">Laporan</TabsTrigger>
          <TabsTrigger value="anggota">Anggota</TabsTrigger>
        </TabsList>

        <TabsContent value="saldo" className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Progress patungan per anggota</CardTitle>
            </CardHeader>
            <CardContent>
              {balances ? (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-line text-left text-xs text-ink-soft">
                          <th className="py-2 pr-3 font-medium">Anggota</th>
                          <th className="py-2 pr-3 font-medium">Peran</th>
                          <th className="py-2 pr-3 text-right font-medium">Target</th>
                          <th className="py-2 pr-3 text-right font-medium">Setoran</th>
                          <th className="py-2 text-right font-medium">Status patungan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeBalances.map((b) => {
                          const progress = getContributionProgress(targetOf(b.member_id), paidOf(b.member_id));
                          const statusClass = progress.status === "complete"
                            ? "text-primary-dark"
                            : progress.status === "no_target"
                              ? "text-ink-soft"
                              : progress.status === "exceeded"
                                ? "text-warning"
                                : "text-danger";
                          return (
                            <tr key={b.member_id} className="border-b border-line last:border-0">
                              <td className="py-2 pr-3 font-medium text-ink">{b.full_name}</td>
                              <td className="py-2 pr-3 text-ink-soft">{PLAN_ROLE_LABEL[b.role]}</td>
                              <td className="py-2 pr-3 text-right tabular-nums text-ink-soft"><Amount value={targetOf(b.member_id)} /></td>
                              <td className="py-2 pr-3 text-right tabular-nums text-ink-soft"><Amount value={paidOf(b.member_id)} /></td>
                              <td className={`py-2 text-right font-semibold tabular-nums ${statusClass}`}>
                                {progress.status === "not_started" ? (
                                  <>Belum setor · kurang <Amount value={progress.amount} /></>
                                ) : progress.status === "incomplete" ? (
                                  <>Kurang <Amount value={progress.amount} /></>
                                ) : progress.status === "complete" ? (
                                  "Target tercapai"
                                ) : progress.status === "exceeded" ? (
                                  <>Lebih setor <Amount value={progress.amount} /></>
                                ) : (
                                  "Target belum diatur"
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-soft">
                    <span className="inline-flex items-center gap-1"><Wallet className="size-3.5" /> Sisa kas: <Amount value={balances.fund_remaining} className="font-semibold text-ink" /></span>
                  </div>
                </>
              ) : (
                <p className="text-sm text-ink-soft">Saldo belum bisa dihitung.</p>
              )}
            </CardContent>
          </Card>

          <details className="group rounded-xl border border-line bg-surface">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
              <span>
                <span className="block text-sm font-semibold text-ink">Pelunasan antaranggota (opsional)</span>
                <span className="mt-1 block text-xs text-ink-soft">Gunakan hanya untuk penggantian biaya yang dibayar pribadi; setoran ke kas bersama tidak perlu dicatat di sini.</span>
              </span>
              <ChevronDown className="size-4 shrink-0 text-ink-soft transition-transform group-open:rotate-180" />
            </summary>
            <div className="border-t border-line px-5 py-4">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-ink-soft">
                  Transfer tidak dilakukan otomatis. Pembayaran yang menunggu konfirmasi belum mengubah saldo.
                </p>
                {isManager ? <SettlementDialog planId={plan.id} members={active} canManage /> : null}
              </div>
              {pendingSettlements > 0 ? (
                <div className="mb-4 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-sm text-warning">
                  {pendingSettlements} pembayaran sedang menunggu konfirmasi dan belum diperhitungkan dalam saran ini.
                </div>
              ) : null}
              {suggestions.length > 0 ? (
                <p className="mb-3 text-sm font-medium text-ink">
                  {suggestions.length} transfer disarankan · total <Amount value={suggestionTotal} className="tabular-nums" />
                </p>
              ) : null}
              {suggestions.length === 0 ? (
                <p className="text-sm text-ink-soft">Tidak ada transfer yang diperlukan berdasarkan transaksi terkonfirmasi saat ini.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {suggestions.map((s, i) => (
                    <li key={i} className="flex flex-col items-start justify-between gap-3 rounded-lg border border-line p-3 sm:flex-row sm:items-center">
                      <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-ink">
                        <span className="font-medium">{nameOf(s.from_member_id)}</span>
                        <ArrowRight className="size-4 text-ink-soft" />
                        <span className="font-medium">{nameOf(s.to_member_id)}</span>
                        <Amount value={s.amount} className="font-semibold tabular-nums" />
                      </div>
                      {myMember?.id === s.from_member_id ? (
                        <SettlementDialog
                          planId={plan.id}
                          members={active}
                          preset={{ from: s.from_member_id, to: s.to_member_id, amount: s.amount }}
                          memberId={myMember.id}
                          triggerLabel="Catat transfer"
                        />
                      ) : isManager ? (
                        <SettlementDialog
                          planId={plan.id}
                          members={active}
                          preset={{ from: s.from_member_id, to: s.to_member_id, amount: s.amount }}
                          canManage
                          triggerLabel="Catat transfer"
                        />
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </details>
        </TabsContent>

        <TabsContent value="kontribusi">
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
              <CardTitle>Kontribusi</CardTitle>
              {myMember ? (
                <ContributionDialog
                  planId={plan.id}
                  members={active}
                  canManage={isManager}
                  memberId={myMember.id}
                />
              ) : null}
            </CardHeader>
            <CardContent>
              {contributions.length === 0 ? (
                <p className="text-sm text-ink-soft">Belum ada setoran tercatat.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-line">
                  {contributions.map((c) => (
                    <li key={c.id} className="flex min-w-0 flex-col items-start gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 max-w-full">
                        <p className="break-words text-sm font-medium text-ink">{historyNameOf(c.member_id)}</p>
                        <p className="text-xs text-ink-soft">{c.paid_at ? formatDate(c.paid_at) : "—"}{c.method ? ` · ${c.method}` : ""}</p>
                      </div>
                      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-3">
                        <Amount
                          value={c.reverses_id ? -c.amount : c.amount}
                          className={`font-semibold tabular-nums ${c.reverses_id ? "text-danger" : "text-ink"}`}
                        />
                        {c.reverses_id ? <span className="text-xs text-danger">Koreksi</span> : null}
                        {!c.reverses_id && reversibleContributions.has(c.id) ? (
                          <span className="text-xs text-ink-soft">Sudah dikoreksi</span>
                        ) : null}
                        <ContributionStatusBadge status={c.status} />
                        {c.status === "pending" && c.created_by !== profile?.id &&
                        (isManager || (Boolean(myMember) && c.created_by === plan.owner_id)) ? (
                          <VerifyButtons contributionId={c.id} />
                        ) : null}
                        {c.status === "pending" ? (
                          <span className="text-xs text-ink-soft">
                            {c.created_by === plan.owner_id
                              ? "Perlu diverifikasi satu anggota aktif selain owner yang mencatat"
                              : "Perlu diverifikasi owner/bendahara selain pencatat"}
                          </span>
                        ) : null}
                        {canCorrectTransactions && c.status === "paid" && !c.reverses_id &&
                        !reversibleContributions.has(c.id) ? (
                          <ReverseTransactionButton planId={plan.id} kind="contribution" transactionId={c.id} />
                        ) : null}
                        {c.proof_path ? <ProofButton path={c.proof_path} /> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pengeluaran">
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
              <CardTitle>Pengeluaran</CardTitle>
              {isManager ? (
                <div className="flex flex-col items-end gap-1">
                  <ExpenseDialog
                    planId={plan.id}
                    members={active}
                    budgets={budgets}
                    categories={expenseCategories.filter((category) => category.is_active)}
                    usesFund={plan.uses_cash_fund}
                    disabled={plan.status !== "collecting" && plan.status !== "in_progress"}
                  />
                  {plan.status === "planning" ? (
                    <p className="max-w-64 text-right text-xs text-ink-soft">
                      Pengeluaran tersedia setelah status plan diubah ke Pengumpulan Dana.
                    </p>
                  ) : plan.status === "completed" || plan.status === "cancelled" ? (
                    <p className="max-w-64 text-right text-xs text-ink-soft">
                      Plan {plan.status === "completed" ? "sudah selesai" : "dibatalkan"}; pengeluaran tidak dapat ditambahkan.
                    </p>
                  ) : null}
                </div>
              ) : null}
            </CardHeader>
            <CardContent>
              {expenses.length === 0 ? (
                <p className="text-sm text-ink-soft">Belum ada pengeluaran tercatat.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-line">
                  {expenses.map((e) => (
                    <li key={e.id} className="flex flex-col items-start justify-between gap-3 py-3 sm:flex-row sm:items-center">
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium text-ink">{e.name}</p>
                        <p className="text-xs text-ink-soft">
                          {e.spent_at ? formatDate(e.spent_at) : "—"} · {e.payer_type === "fund" ? "Kas bersama" : nameOf(e.payer_member_id ?? "")}
                        </p>
                        {e.description ? <p className="mt-1 whitespace-pre-wrap text-sm text-ink-soft">{e.description}</p> : null}
                        {e.category_id || e.budget_item_id ? (
                          <p className="mt-1 text-xs text-ink-soft">
                            {e.category_id ? expenseCategories.find((category) => category.id === e.category_id)?.name ?? "Kategori" : null}
                            {e.category_id && e.budget_item_id ? " · " : null}
                            {e.budget_item_id ? budgets.find((item) => item.id === e.budget_item_id)?.name ?? "Item budget" : null}
                          </p>
                        ) : null}
                      </div>
                    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-3">
                        <Amount
                          value={e.reverses_id ? -e.amount : e.amount}
                          className={`font-semibold tabular-nums ${e.reverses_id ? "text-danger" : "text-ink"}`}
                        />
                        {e.reverses_id ? <span className="text-xs text-danger">Koreksi</span> : null}
                        {!e.reverses_id && reversibleExpenses.has(e.id) ? (
                          <span className="text-xs text-ink-soft">Sudah dikoreksi</span>
                        ) : null}
                        {canCorrectTransactions && !e.reverses_id &&
                        !reversibleExpenses.has(e.id) ? (
                          <ReverseTransactionButton planId={plan.id} kind="expense" transactionId={e.id} />
                        ) : null}
                        {e.receipt_path ? <ProofButton path={e.receipt_path} label="Struk" /> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="budget">
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
              <CardTitle>Rincian budget</CardTitle>
              <BudgetItemsDialog
                planId={plan.id}
                items={budgets}
                canEdit={canEditBudget}
                requiresReason={plan.status !== "planning"}
              />
            </CardHeader>
            <CardContent>
              {budgets.length === 0 ? (
                <p className="text-sm text-ink-soft">Belum ada rincian budget.</p>
              ) : (
                <>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-xs text-ink-soft">
                        <th className="py-2 pr-3 font-medium">Item</th>
                        <th className="py-2 text-right font-medium">Estimasi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {budgets.map((b) => (
                        <tr key={b.id} className="border-b border-line last:border-0">
                          <td className="py-2 pr-3 font-medium text-ink">{b.name}</td>
                          <td className="py-2 text-right tabular-nums text-ink"><Amount value={b.est_amount} /></td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="font-semibold text-ink">
                        <td className="pt-3">Total target patungan</td>
                        <td className="pt-3 text-right tabular-nums"><Amount value={plan.target_budget} /></td>
                      </tr>
                    </tfoot>
                  </table>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="laporan">
          <PlanReport
            report={report}
            budgets={budgets}
            members={members}
            categories={expenseCategories}
            targetBudget={plan.target_budget}
            fundRemaining={balances?.fund_remaining ?? null}
          />
        </TabsContent>

        <TabsContent value="anggota">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Anggota aktif</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-3 text-xs text-ink-soft">
                Anggota yang sudah keluar tidak ditampilkan di daftar aktif. Nama pada transaksi lama tetap disimpan untuk riwayat.
              </p>
              {myMember && !isOwner ? (
                <div className="mb-3 flex justify-end">
                  <LeavePlanButton planId={plan.id} />
                </div>
              ) : null}
              <ul className="flex flex-col divide-y divide-line">
                {active.map((m) => (
                  <li key={m.id} className="flex flex-col items-start justify-between gap-3 py-3 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar>
                        {m.profile?.avatar_url ? <AvatarImage src={m.profile.avatar_url} alt={m.profile.full_name} /> : null}
                        <AvatarFallback>{initials(m.profile?.full_name ?? "?")}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium text-ink">{m.profile?.full_name ?? "Anggota"}</p>
                        <p className="text-xs text-ink-soft">{PLAN_ROLE_LABEL[m.role]}</p>
                      </div>
                    </div>
                    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-3">
                      <Amount value={m.target_amount} className="text-sm tabular-nums text-ink-soft" />
                      <MemberStatusBadge status={m.status} />
                      {isOwner && m.status === "active" && m.role !== "owner" && m.user_id !== profile?.id ? (
                        <MemberActions planId={plan.id} member={m} usesFund={plan.uses_cash_fund} />
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {settlements.length > 0 ? (
        <Card>
          <CardHeader><CardTitle>Riwayat pelunasan antaranggota</CardTitle></CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y divide-line">
              {settlements.map((s) => (
                <li key={s.id} className="flex flex-col items-start justify-between gap-3 py-3 sm:flex-row sm:items-center">
                  <span className="inline-flex min-w-0 flex-wrap items-center gap-2 text-sm text-ink">
                    {historyNameOf(s.from_member_id)} <ArrowRight className="size-4 text-ink-soft" /> {historyNameOf(s.to_member_id)}
                  </span>
                  <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-3">
                    <Amount
                      value={s.reverses_id ? -s.amount : s.amount}
                      className={`font-semibold tabular-nums ${s.reverses_id ? "text-danger" : "text-ink"}`}
                    />
                    {s.reverses_id ? <span className="text-xs text-danger">Koreksi</span> : null}
                    {!s.reverses_id && reversibleSettlements.has(s.id) ? (
                      <span className="text-xs text-ink-soft">Sudah dikoreksi</span>
                    ) : null}
                    <SettlementStatusBadge status={s.status} />
                    {s.status === "pending" ? (
                      <span className="text-xs text-ink-soft">
                        Perlu dikonfirmasi penerima atau owner/bendahara selain pencatat
                      </span>
                    ) : null}
                    {s.status === "pending" && s.created_by !== profile?.id &&
                    (isManager || members.find((m) => m.id === s.to_member_id)?.user_id === profile?.id) ? (
                      <ConfirmSettlementButtons settlementId={s.id} />
                    ) : null}
                    {canCorrectTransactions && s.status === "paid" && !s.reverses_id &&
                    !reversibleSettlements.has(s.id) ? (
                      <ReverseTransactionButton planId={plan.id} kind="settlement" transactionId={s.id} />
                    ) : null}
                    {s.proof_path ? <ProofButton path={s.proof_path} /> : null}
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader><CardTitle>Riwayat aktivitas</CardTitle></CardHeader>
        <CardContent>
          {activityLogs.length === 0 ? (
            <p className="text-sm text-ink-soft">Belum ada aktivitas tercatat.</p>
          ) : (
            <ol
              aria-label="Daftar riwayat aktivitas"
              tabIndex={0}
              className="max-h-[22.5rem] overflow-y-auto overscroll-auto pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              {activityLogs.map((entry) => (
                <li key={entry.id} className="flex h-[4.5rem] shrink-0 flex-col justify-center gap-1 border-b border-line py-1.5 last:border-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{activityLabel(entry.action)}</p>
                    <p className="truncate text-xs text-ink-soft">{actorName(entry.actor_id)}</p>
                  </div>
                  <time dateTime={entry.created_at} className="shrink-0 whitespace-nowrap text-xs text-ink-soft">
                    {new Intl.DateTimeFormat("id-ID", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(entry.created_at))}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}