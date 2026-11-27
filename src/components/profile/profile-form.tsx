"use client";
import { useFormState } from "react-dom";
import { updateProfileAction, type MiscState } from "@/app/actions/misc";
import { SubmitButton } from "@/components/auth/submit-button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Profile } from "@/lib/types";

const initial: MiscState = { error: null };

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action] = useFormState(updateProfileAction, initial);

  return (
    <Card>
      <CardContent className="pt-6">
        <form action={action} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="full_name">Nama lengkap</Label>
            <Input id="full_name" name="full_name" defaultValue={profile.full_name} required />
          </div>
          {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
          {state.ok ? <p className="text-sm text-primary-dark">Profil tersimpan.</p> : null}
          <SubmitButton>Simpan</SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}