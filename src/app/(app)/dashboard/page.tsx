import Link from "next/link";
import { FolderKanban, Plus } from "lucide-react";
import { PlanCard } from "@/components/plan-card";
import { EmptyState } from "@/components/empty-state";
import { JoinViaCodeButton } from "@/components/plans/join-via-code-button";
import { Button } from "@/components/ui/button";
import { Amount } from "@/components/money";
import { OnboardingChecklist } from "@/components/onboarding-checklist";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { DASHBOARD_REALTIME } from "@/lib/realtime";
import { getOnboardingState, listMyPlans } from "@/lib/data";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const [rows, onboarding] = await Promise.all([listMyPlans(), getOnboardingState()]);
  const active = rows.filter((r) => r.plans.status !== "completed" && r.plans.status !== "cancelled");
  const totalTarget = rows.reduce((a, r) => a + r.plans.target_budget, 0);
  const onboardingDone = onboarding.hasPlan && onboarding.hasInvited && onboarding.hasContribution;

  return (
    <div className="flex flex-col gap-8">
      <RealtimeRefresh spec={DASHBOARD_REALTIME} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Dashboard</h1>
          <p className="text-sm text-ink-soft">Ringkasan kegiatan bersama kamu.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <JoinViaCodeButton />
          <Button asChild><Link href="/plans/new"><Plus /> Buat Plan</Link></Button>
        </div>
      </div>

      {onboardingDone ? null : <OnboardingChecklist state={onboarding} />}

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Plan aktif" value={String(active.length)} />
        <Stat label="Total plan" value={String(rows.length)} />
        <div className="rounded-card border border-line bg-surface p-5 shadow-card">
          <p className="text-xs text-ink-soft">Total target budget</p>
          <Amount value={totalTarget} className="mt-1 block text-2xl font-bold text-ink" />
        </div>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-soft">Plan kamu</h2>
        {rows.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="Belum ada plan"
            description="Buat plan pertama untuk mulai merencanakan kegiatan bersama."
            action={<Button asChild><Link href="/plans/new"><Plus /> Buat Plan</Link></Button>}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((r) => <PlanCard key={r.plans.id} plan={r.plans} role={r.role} />)}
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-card border border-line bg-surface p-5 shadow-card">
      <p className="text-xs text-ink-soft">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{value}</p>
    </div>
  );
}