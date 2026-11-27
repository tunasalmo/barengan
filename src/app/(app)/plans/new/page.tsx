import { NewPlanForm } from "@/components/plans/new-plan-form";

export const metadata = { title: "Buat Plan" };

export default function NewPlanPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold tracking-tight text-ink">Buat Plan</h1>
      <p className="mt-1 text-sm text-ink-soft">
        Tentukan nama dan rincian budget. Total budget dihitung otomatis dari rincian.
      </p>
      <div className="mt-6">
        <NewPlanForm />
      </div>
    </div>
  );
}