"use client";
import Link from "next/link";
import { useFormState } from "react-dom";
import { requestResetAction, type AuthState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/auth/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: AuthState = { error: null };

export function ResetForm() {
  const [state, action] = useFormState(requestResetAction, initial);
  if (state.ok) {
    return (
      <div className="flex flex-col gap-3 text-sm">
        <p className="text-ink">
          Jika email terdaftar, kode OTP telah dikirim. Periksa kotak masuk (dan folder spam).
        </p>
        <Link href="/reset/confirm" className="font-medium text-primary-dark hover:underline">
          Sudah punya kode? Atur ulang kata sandi
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required placeholder="nama@email.com" />
      </div>
      {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
      <SubmitButton>Kirim kode</SubmitButton>
      <Link href="/login" className="text-center text-sm text-ink-soft hover:text-ink">Kembali ke masuk</Link>
    </form>
  );
}