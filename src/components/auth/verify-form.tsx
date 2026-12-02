"use client";
import { useFormState } from "react-dom";
import { verifyAction, type AuthState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/auth/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: AuthState = { error: null };
const OTP_LENGTH = Number(process.env.NEXT_PUBLIC_OTP_LENGTH ?? 6);

export function VerifyForm({ email, next }: { email: string; next: string }) {
  const [state, action] = useFormState(verifyAction, initial);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="next" value={next} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="token">Kode OTP</Label>
        <Input
          id="token"
          name="token"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          maxLength={OTP_LENGTH}
          placeholder={"•".repeat(OTP_LENGTH)}
          className="text-center text-lg tracking-[0.4em] tabular-nums"
        />
      </div>
      {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
      <SubmitButton>Verifikasi</SubmitButton>
    </form>
  );
}