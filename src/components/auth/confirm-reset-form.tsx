"use client";
import { useFormState } from "react-dom";
import { confirmResetAction, type AuthState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/auth/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: AuthState = { error: null };

export function ConfirmResetForm({ email }: { email: string }) {
  const [state, action] = useFormState(confirmResetAction, initial);
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" defaultValue={email} required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="token">Kode OTP</Label>
        <Input id="token" name="token" inputMode="numeric" autoComplete="one-time-code" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Kata sandi baru</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} />
      </div>
      {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
      <SubmitButton>Simpan kata sandi</SubmitButton>
    </form>
  );
}