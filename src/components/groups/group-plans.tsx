"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { Amount } from "@/components/money";
import { PlanStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/input";
import type { GroupPlanSummary, PlanStatus } from "@/lib/types";

type PlanFilter = "all" | "planning" | "active" | "completed" | "archived" | "cancelled";

const activeStatuses: PlanStatus[] = ["collecting", "in_progress"];

function matchesFilter(plan: GroupPlanSummary, filter: PlanFilter): boolean {
  if (filter === "all") return true;
  if (filter === "archived") return plan.archived_at !== null;
  if (plan.archived_at) return false;
  if (filter === "planning") return plan.status === "planning";
  if (filter === "active") return activeStatuses.includes(plan.status);
  return plan.status === filter;
}

export function GroupPlans({ plans }: { plans: GroupPlanSummary[] }) {
  const [filter, setFilter] = useState<PlanFilter>("all");
  const visiblePlans = useMemo(() => plans.filter((plan) => matchesFilter(plan, filter)), [filter, plans]);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-ink">Plan dalam grup</h2>
        <Select
          aria-label="Filter plan berdasarkan status"
          value={filter}
          onChange={(event) => setFilter(event.target.value as PlanFilter)}
          className="w-full sm:w-48"
        >
          <option value="all">Semua status</option>
          <option value="planning">Draft</option>
          <option value="active">Aktif</option>
          <option value="completed">Selesai</option>
          <option value="cancelled">Dibatalkan</option>
          <option value="archived">Diarsipkan</option>
        </Select>
      </div>

      {visiblePlans.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-ink-soft">
            {plans.length === 0 ? "Belum ada plan dalam grup ini." : "Tidak ada plan dengan status tersebut."}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {visiblePlans.map((plan) => {
            const progress = plan.target_budget > 0
              ? Math.min(100, Math.max(0, (plan.contributed_amount / plan.target_budget) * 100))
              : 0;
            return (
              <Card key={plan.plan_id}>
                <CardContent className="flex h-full flex-col gap-3 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="min-w-0 flex-1 break-words font-semibold text-ink">{plan.name}</h3>
                    {plan.archived_at ? (
                      <span className="rounded-full bg-background px-2 py-1 text-xs text-ink-soft">Diarsipkan</span>
                    ) : (
                      <PlanStatusBadge status={plan.status} />
                    )}
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between gap-3 text-xs text-ink-soft">
                      <span>Terkumpul</span>
                      <span><Amount value={plan.contributed_amount} /> / <Amount value={plan.target_budget} /></span>
                    </div>
                    <Progress value={progress} aria-label={`Progres dana ${plan.name}`} />
                  </div>
                  <div className="mt-auto flex justify-end pt-1">
                    {plan.can_access ? (
                      <Button asChild size="sm" variant="secondary">
                        <Link href={`/plans/${plan.plan_id}`}>Buka plan <ArrowRight /></Link>
                      </Button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-ink-soft">
                        <LockKeyhole className="size-3.5" /> Kamu belum menjadi anggota plan ini
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
