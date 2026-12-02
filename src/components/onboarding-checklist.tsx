"use client";
import Link from "next/link";
import { ArrowRight, Check, Circle, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { OnboardingState } from "@/lib/data";

const DISMISS_KEY = "barengan:onboarding-dismissed";

interface Step {
  title: string;
  description: string;
  done: boolean;
  href: string;
  cta: string;
}

/**
 * Panduan alur awal (buat plan → undang → setoran pertama). Bisa disembunyikan
 * pengguna; pilihan itu disimpan di localStorage agar tidak muncul lagi.
 * Komponen hanya dirender server selama alur belum selesai.
 */
export function OnboardingChecklist({ state }: { state: OnboardingState }) {
  // Mulai tersembunyi agar tidak ada kedipan sebelum localStorage terbaca.
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(window.localStorage.getItem(DISMISS_KEY) !== "1");
  }, []);

  if (!visible) return null;

  const steps: Step[] = [
    {
      title: "Buat plan pertama",
      description: "Tentukan target budget dan tanggal kegiatan.",
      done: state.hasPlan,
      href: "/plans/new",
      cta: "Buat plan",
    },
    {
      title: "Undang anggota",
      description: "Bagikan tautan undangan atau kode gabung 8 digit.",
      done: state.hasInvited,
      href: state.planId ? `/plans/${state.planId}` : "/plans",
      cta: "Buka plan",
    },
    {
      title: "Catat setoran pertama",
      description: "Catat dana yang masuk lalu verifikasi agar masuk saldo.",
      done: state.hasContribution,
      href: state.planId ? `/plans/${state.planId}` : "/plans",
      cta: "Catat setoran",
    },
  ];

  const doneCount = steps.filter((step) => step.done).length;

  function dismiss() {
    window.localStorage.setItem(DISMISS_KEY, "1");
    setVisible(false);
  }

  return (
    <section
      aria-labelledby="onboarding-title"
      className="rounded-card border border-line bg-surface p-5 shadow-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="onboarding-title" className="text-sm font-semibold text-ink">Mulai di sini</h2>
          <p className="mt-0.5 text-xs text-ink-soft">
            {doneCount} dari {steps.length} langkah selesai.
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Sembunyikan panduan"
          className="rounded-md p-1 text-ink-soft hover:bg-background hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <ol className="mt-4 flex flex-col gap-3">
        {steps.map((step, index) => (
          <li key={step.title} className="flex items-start gap-3">
            <span className="mt-0.5" aria-hidden>
              {step.done ? <Check className="size-4 text-primary-dark" /> : <Circle className="size-4 text-ink-soft/50" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn("text-sm font-medium", step.done ? "text-ink-soft line-through" : "text-ink")}>
                <span className="tabular-nums">{index + 1}.</span> {step.title}
                <span className="sr-only">{step.done ? " (selesai)" : " (belum selesai)"}</span>
              </p>
              <p className="mt-0.5 text-xs text-ink-soft">{step.description}</p>
            </div>
            {step.done ? null : (
              <Button asChild size="sm" variant={index === doneCount ? "primary" : "secondary"}>
                <Link href={step.href}>
                  {step.cta} <ArrowRight />
                </Link>
              </Button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
