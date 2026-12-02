import { FolderKanban } from "lucide-react";
import { PlanCard } from "@/components/plan-card";
import { EmptyState } from "@/components/empty-state";
import { listMyPlans } from "@/lib/data";

export const metadata = { title: "Plan" };

export default async function PlansPage() {
  const rows = await listMyPlans();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight text-ink">Plan</h1>
      {rows.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="Belum ada plan"
          description="Buat plan dari nol atau gunakan template kategori."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((r) => <PlanCard key={r.plans.id} plan={r.plans} role={r.role} />)}
        </div>
      )}
    </div>
  );
}