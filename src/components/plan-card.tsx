import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PlanStatusBadge } from "@/components/status-badge";
import { Amount } from "@/components/money";
import { Card } from "@/components/ui/card";
import { SPLIT_LABEL, type Plan } from "@/lib/types";

export function PlanCard({ plan, role }: { plan: Plan; role: string }) {
  return (
    <Link href={`/plans/${plan.id}`} className="group block">
      <Card className="flex h-full flex-col gap-3 p-5 transition-colors group-hover:border-primary/40">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <h3 className="min-w-0 break-words text-base font-semibold text-ink">{plan.name}</h3>
          <PlanStatusBadge status={plan.status} />
        </div>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs text-ink-soft">Target budget</p>
            <Amount value={plan.target_budget} className="text-lg font-bold text-ink" />
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-soft">
            {SPLIT_LABEL[plan.split_method]} · {role}
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </Card>
    </Link>
  );
}