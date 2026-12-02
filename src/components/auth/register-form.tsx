"use client";
import Link from "next/link";
import { useFormState } from "react-dom";
import { registerAction, type AuthState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/auth/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: AuthState = { error: null };

export function RegisterForm({ next }: { next: string }) {
  const [state, action] = useFormState(registerAction, initial);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="full_name">Nama lengkap</Label>
        <Input id="full_name" name="full_name" autoComplete="name" required placeholder="Nama kamu" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required placeholder="nama@email.com" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Kata sandi</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} />
        <p className="text-xs text-ink-soft">Minimal 8 karakter.</p>
      </div>
      {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
      <SubmitButton>Daftar</SubmitButton>
      <p className="text-center text-sm text-ink-soft">
        Sudah punya akun?{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-medium text-primary-dark hover:underline">Masuk</Link>
      </p>
    </form>
  );
}