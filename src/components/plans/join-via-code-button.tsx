"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useFormState } from "react-dom";
import { KeyRound } from "lucide-react";
import { joinViaCodeAction, type JoinCodeState } from "@/app/actions/plans";
import { SubmitButton } from "@/components/auth/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: JoinCodeState = { error: null };

export function JoinViaCodeButton({
  compact = false,
  onClick,
}: {
  compact?: boolean;
  onClick?: () => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, action] = useFormState(joinViaCodeAction, initial);

  useEffect(() => {
    if (state.planId) router.push(`/plans/${state.planId}`);
  }, [state.planId, router]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="secondary"
          size="md"
          className={compact ? "w-full md:size-9 md:px-0" : "w-full"}
          onClick={onClick}
          aria-label="Gabung dengan kode"
          title={compact ? "Gabung dengan kode" : undefined}
        >
          <KeyRound />
          <span className={compact ? "md:sr-only" : undefined}>Gabung dengan kode</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Gabung ke plan</DialogTitle>
          <DialogDescription>Masukkan kode numerik 8 digit yang dibagikan oleh owner atau bendahara.</DialogDescription>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="join-code">Kode gabung</Label>
            <Input
              id="join-code"
              name="code"
              type="text"
              inputMode="numeric"
              pattern="[0-9]{8}"
              minLength={8}
              maxLength={8}
              autoComplete="one-time-code"
              placeholder="00000000"
              required
              className="text-center font-mono text-lg tracking-[0.25em]"
            />
          </div>
          {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
          <SubmitButton>Gabung</SubmitButton>
        </form>
      </DialogContent>
    </Dialog>
  );
}
