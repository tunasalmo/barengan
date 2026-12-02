"use client";
import Link from "next/link";
import { useFormState } from "react-dom";
import { loginAction, type AuthState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/auth/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: AuthState = { error: null };

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useFormState(loginAction, initial);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required placeholder="nama@email.com" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Kata sandi</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
      <SubmitButton>Masuk</SubmitButton>
      <div className="flex items-center justify-between text-sm">
        <Link href="/reset" className="text-ink-soft hover:text-ink">Lupa kata sandi?</Link>
        <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-medium text-primary-dark hover:underline">Daftar</Link>
      </div>
    </form>
  );
}