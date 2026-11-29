"use client";
import { Check, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useFormState } from "react-dom";
import { verifyContributionAction, type ActionState } from "@/app/actions/plans";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const initial: ActionState = { error: null };

export function VerifyButtons({ contributionId }: { contributionId: string }) {
  const router = useRouter();
  const [approveState, approveAction] = useFormState(verifyContributionAction, initial);
  const [rejectState, rejectAction] = useFormState(verifyContributionAction, initial);

  useEffect(() => {
    if (approveState.ok || rejectState.ok) router.refresh();
  }, [approveState.ok, rejectState.ok, router]);

  return (
    <div className="flex flex-wrap items-center gap-1">
      <form action={approveAction}>
        <input type="hidden" name="contribution_id" value={contributionId} />
        <input type="hidden" name="approve" value="true" />
        <Button type="submit" variant="soft" size="sm"><Check /> Verifikasi</Button>
      </form>
      <form action={rejectAction} className="flex min-w-0 items-center gap-1">
        <input type="hidden" name="contribution_id" value={contributionId} />
        <input type="hidden" name="approve" value="false" />
        <Input name="reason" placeholder="Alasan tolak" required className="h-8 min-w-0 w-32 text-xs" />
        <Button type="submit" variant="ghost" size="sm" className="shrink-0 text-danger"><X /> Tolak</Button>
      </form>
      {approveState.error || rejectState.error ? (
        <span className="text-xs text-danger">{approveState.error ?? rejectState.error}</span>
      ) : null}
    </div>
  );
}