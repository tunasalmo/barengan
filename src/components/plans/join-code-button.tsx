"use client";

import { Check, Copy, KeyRound, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { useFormState } from "react-dom";
import { rotateJoinCodeAction, type JoinCodeState } from "@/app/actions/plans";
import { SubmitButton } from "@/components/auth/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatDate } from "@/lib/utils";

const initial: JoinCodeState = { error: null };

export function JoinCodeButton({ planId }: { planId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useFormState(rotateJoinCodeAction, initial);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!state.code) setCopied(false);
  }, [state.code]);

  async function copyCode() {
    if (!state.code) return;
    await navigator.clipboard.writeText(state.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="secondary"><KeyRound /> Kode gabung</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Kode gabung plan</DialogTitle></DialogHeader>
        {state.code ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-ink-soft">Bagikan kode ini kepada anggota. Kode berlaku sampai {formatDate(state.expiresAt)}.</p>
            <div className="flex items-center gap-2">
              <p className="flex-1 rounded-lg border border-line bg-background px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.25em] text-ink">
                {state.code}
              </p>
              <Button type="button" variant="secondary" size="icon" onClick={copyCode} aria-label="Salin kode gabung">
                {copied ? <Check /> : <Copy />}
              </Button>
            </div>
            <form action={action}>
              <input type="hidden" name="plan_id" value={planId} />
              <SubmitButton variant="secondary"><RefreshCw /> Rotasi kode</SubmitButton>
            </form>
          </div>
        ) : (
          <form action={action} className="flex flex-col gap-4">
            <input type="hidden" name="plan_id" value={planId} />
            <p className="text-sm text-ink-soft">Buat kode numerik unik yang berlaku selama 7 hari.</p>
            {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
            <SubmitButton><KeyRound /> Buat kode gabung</SubmitButton>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
