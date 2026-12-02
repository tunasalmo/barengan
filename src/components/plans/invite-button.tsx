"use client";
import { Check, Copy, Link2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useFormState } from "react-dom";
import { createInvitationAction, type InviteState } from "@/app/actions/plans";
import { SubmitButton } from "@/components/auth/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: InviteState = { error: null };

export function InviteButton({ planId, groupId }: { planId?: string; groupId?: string }) {
  const scopeName = groupId ? "grup" : "plan";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, action] = useFormState(createInvitationAction, initial);
  const [copied, setCopied] = useState(false);
  const initialRefreshDone = useRef(false);

  useEffect(() => {
    if (state.token && !initialRefreshDone.current) {
      initialRefreshDone.current = true;
      router.refresh();
    }
  }, [state.token, router]);

  const link =
    state.token && typeof window !== "undefined"
      ? `${window.location.origin}/join/${state.token}`
      : "";

  async function copy() {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="secondary"><Link2 /> Undang</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Undang anggota ke {scopeName}</DialogTitle></DialogHeader>
        {state.token ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-ink-soft">Bagikan tautan undangan {scopeName} ini. Token hanya ditampilkan sekali.</p>
            <div className="flex items-center gap-2">
              <Input readOnly value={link} className="flex-1 text-xs" />
              <Button type="button" variant="secondary" size="icon" onClick={copy} aria-label="Salin tautan">
                {copied ? <Check /> : <Copy />}
              </Button>
            </div>
          </div>
        ) : (
          <form action={action} className="flex flex-col gap-4">
            {planId ? <input type="hidden" name="plan_id" value={planId} /> : null}
            {groupId ? <input type="hidden" name="group_id" value={groupId} /> : null}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="max_uses">Batas pemakaian (opsional)</Label>
              <Input id="max_uses" name="max_uses" type="number" min={1} placeholder="Tanpa batas" />
            </div>
            {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
            <SubmitButton>Buat tautan undangan {scopeName}</SubmitButton>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}