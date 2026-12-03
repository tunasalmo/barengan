"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { KeyRound, LogOut } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { updateProfileAction, type MiscState } from "@/app/actions/misc";
import { SubmitButton } from "@/components/auth/submit-button";
import { useRefreshTransition } from "@/components/refresh-feedback";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Profile } from "@/lib/types";

const initial: MiscState = { error: null };

export function ProfileForm({ profile, email }: { profile: Profile; email: string }) {
  const { isRefreshing, refresh } = useRefreshTransition();
  const [state, setState] = useState<MiscState>(initial);
  const [saving, setSaving] = useState(false);
  const [savedName, setSavedName] = useState(profile.full_name.trim());
  const [fullName, setFullName] = useState(profile.full_name);
  const normalizedName = fullName.trim();
  const canSave = normalizedName.length >= 2 && normalizedName !== savedName;

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || isRefreshing || !canSave) return;

    setSaving(true);
    setState(initial);
    const formData = new FormData(event.currentTarget);
    const submittedName = normalizedName;
    try {
      const result = await updateProfileAction(state, formData);
      setState(result);
      if (result.ok) {
        setSavedName(submittedName);
        setFullName(submittedName);
        refresh("Profil berhasil diperbarui.");
      }
    } catch (error) {
      setState({
        error: error instanceof Error ? error.message : "Gagal menyimpan profil.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={saveProfile}>
        <Card>
          <CardHeader>
            <CardTitle>Informasi profil</CardTitle>
            <CardDescription>Nama ini terlihat oleh anggota plan lain.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="full_name">Nama lengkap</Label>
              <Input
                id="full_name"
                name="full_name"
                value={fullName}
                onChange={(event) => {
                  setFullName(event.target.value);
                  setState(initial);
                }}
                required
                minLength={2}
                disabled={saving || isRefreshing}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" value={email} readOnly disabled className="bg-background text-ink-soft" />
              <p className="text-xs text-ink-soft">Email dipakai untuk masuk dan menerima kode OTP.</p>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-ink">Zona waktu</span>
              <span className="text-sm text-ink-soft">{profile.timezone ?? "Asia/Jakarta"}</span>
            </div>
            {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
            {state.ok ? <p className="text-sm text-primary-dark">Perubahan tersimpan.</p> : null}
          </CardContent>
          <CardFooter className="justify-end">
            <SubmitButton
              disabled={!canSave}
              loading={saving || isRefreshing}
              loadingText={isRefreshing ? "Memperbarui…" : "Menyimpan…"}
            >
              Simpan perubahan
            </SubmitButton>
          </CardFooter>
        </Card>
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Keamanan akun</CardTitle>
          <CardDescription>Kata sandi dan sesi perangkat ini.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-ink">Kata sandi</p>
            <p className="text-xs text-ink-soft">Ganti lewat kode OTP yang dikirim ke emailmu.</p>
          </div>
          <Button asChild variant="secondary" size="sm">
            <Link href="/reset">
              <KeyRound /> Ganti kata sandi
            </Link>
          </Button>
        </CardContent>
        <CardFooter className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-ink">Keluar dari akun</p>
            <p className="text-xs text-ink-soft">Akhiri sesi di perangkat ini.</p>
          </div>
          <form action={logoutAction}>
            <SubmitButton variant="ghost" size="sm" className="w-auto" loadingText="Keluar…">
              <LogOut /> Keluar
            </SubmitButton>
          </form>
        </CardFooter>
      </Card>
    </div>
  );
}