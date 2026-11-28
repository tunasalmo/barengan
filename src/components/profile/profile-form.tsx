"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useFormState } from "react-dom";
import { Camera, KeyRound, LogOut, Trash2 } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { updateProfileAction, type MiscState } from "@/app/actions/misc";
import { SubmitButton } from "@/components/auth/submit-button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { AVATAR_MAX_BYTES } from "@/lib/avatar";
import type { Profile } from "@/lib/types";
import { cn, initials } from "@/lib/utils";

const initial: MiscState = { error: null };

export function ProfileForm({ profile, email }: { profile: Profile; email: string }) {
  const [state, action] = useFormState(updateProfileAction, initial);
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const objectUrl = useRef<string | null>(null);
  const [preview, setPreview] = useState<string | null>(profile.avatar_url ?? null);
  const [removed, setRemoved] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state.ok, router]);

  useEffect(
    () => () => {
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    },
    [],
  );

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    const url = URL.createObjectURL(file);
    objectUrl.current = url;
    setPreview(url);
    setFileName(file.name);
    setRemoved(false);
  }

  function onRemove() {
    if (objectUrl.current) {
      URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = null;
    }
    if (fileRef.current) fileRef.current.value = "";
    setPreview(null);
    setFileName(null);
    setRemoved(true);
  }

  return (
    <div className="space-y-6">
      <form action={action} className="grid gap-6 lg:grid-cols-5">
        <input type="hidden" name="remove_avatar" value={removed ? "1" : "0"} />

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Foto profil</CardTitle>
            <CardDescription>Tampil di menu dan daftar anggota plan.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-center gap-4">
              <Avatar className="size-24">
                {preview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} alt="Pratinjau foto profil" className="size-full object-cover" />
                ) : (
                  <AvatarFallback className="text-2xl">{initials(profile.full_name)}</AvatarFallback>
                )}
              </Avatar>
              <div className="flex flex-col items-start gap-1">
                <label
                  htmlFor="avatar"
                  className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "cursor-pointer")}
                >
                  <Camera /> {preview ? "Ganti foto" : "Pilih foto"}
                </label>
                <input
                  ref={fileRef}
                  id="avatar"
                  name="avatar"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={onPick}
                />
                {preview ? (
                  <Button type="button" variant="ghost" size="sm" className="text-danger" onClick={onRemove}>
                    <Trash2 /> Hapus foto
                  </Button>
                ) : null}
              </div>
            </div>
            <p className="text-xs text-ink-soft">
              JPG, PNG, atau WebP, maksimal {Math.round(AVATAR_MAX_BYTES / (1024 * 1024))} MB.
              {fileName ? ` Dipilih: ${fileName}` : ""}
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Informasi profil</CardTitle>
            <CardDescription>Nama ini terlihat oleh anggota plan lain.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="full_name">Nama lengkap</Label>
              <Input id="full_name" name="full_name" defaultValue={profile.full_name} required minLength={2} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" value={email} readOnly disabled className="bg-background text-ink-soft" />
              <p className="text-xs text-ink-soft">
                Email dipakai untuk masuk dan menerima kode OTP.
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-ink">Zona waktu</span>
              <span className="text-sm text-ink-soft">{profile.timezone ?? "Asia/Jakarta"}</span>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-3 lg:col-span-5">
          {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
          {state.ok ? <p className="text-sm text-primary-dark">Perubahan tersimpan.</p> : null}
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-ink-soft">Foto dan nama disimpan bersama.</p>
            <SubmitButton>Simpan perubahan</SubmitButton>
          </div>
        </div>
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
        <CardFooter className="justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-ink">Keluar dari akun</p>
            <p className="text-xs text-ink-soft">Akhiri sesi di perangkat ini.</p>
          </div>
          <form action={logoutAction}>
            <Button type="submit" variant="ghost" size="sm">
              <LogOut /> Keluar
            </Button>
          </form>
        </CardFooter>
      </Card>
    </div>
  );
}