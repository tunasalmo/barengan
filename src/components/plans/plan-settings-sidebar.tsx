"use client";

import { Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { EditPlanDialog } from "@/components/plans/edit-plan-dialog";
import { JoinCodeButton } from "@/components/plans/join-code-button";
import type { PlanCategory } from "@/lib/data";
import type { Plan, PlanMember } from "@/lib/types";

export function PlanSettingsSidebar({
  plan,
  members,
  categories,
  canEdit,
  canManageJoinCode,
}: {
  plan: Plan;
  members: PlanMember[];
  categories: PlanCategory[];
  canEdit: boolean;
  canManageJoinCode: boolean;
}) {
  const canManage = canEdit || canManageJoinCode;
  if (!canManage) return null;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" size="icon" variant="ghost" aria-label="Pengaturan plan">
          <Settings aria-hidden />
        </Button>
      </DialogTrigger>
      <DialogContent className="left-auto right-0 top-0 h-dvh max-h-dvh w-full max-w-none translate-x-0 translate-y-0 gap-0 rounded-none border-y-0 border-r-0 p-0 sm:w-[26rem] sm:rounded-l-card">
        <div className="flex flex-col gap-6 overflow-y-auto overscroll-auto p-6 pt-14">
          <DialogHeader>
            <DialogTitle>Pengaturan plan</DialogTitle>
            <DialogDescription>Kelola detail plan dan kode gabung.</DialogDescription>
          </DialogHeader>

          {canManageJoinCode ? (
            <section className="flex flex-col gap-3 border-t border-line pt-5">
              <div>
                <h3 className="text-sm font-semibold text-ink">Kode gabung</h3>
                <p className="mt-1 text-xs text-ink-soft">Buat atau rotasi kode untuk mengundang anggota.</p>
              </div>
              <JoinCodeButton planId={plan.id} />
            </section>
          ) : null}

          {canEdit ? (
            <section className="flex flex-col gap-3 border-t border-line pt-5">
              <div>
                <h3 className="text-sm font-semibold text-ink">Detail plan</h3>
                <p className="mt-1 text-xs text-ink-soft">Ubah informasi, target, atau pembagian kontribusi.</p>
              </div>
              <EditPlanDialog plan={plan} members={members} categories={categories} />
            </section>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
