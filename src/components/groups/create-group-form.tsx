"use client";

import { Plus } from "lucide-react";
import { useFormState } from "react-dom";
import { createGroupAction, type GroupActionState } from "@/app/actions/groups";
import { SubmitButton } from "@/components/auth/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: GroupActionState = { error: null };

export function CreateGroupForm() {
  const [state, action] = useFormState(createGroupAction, initial);
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button><Plus /> Buat grup</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Buat grup</DialogTitle>
          <DialogDescription>Buat ruang bersama untuk orang-orang yang sering berkegiatan bersama.</DialogDescription>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="create-group-name">Nama grup</Label>
            <Input id="create-group-name" name="name" required maxLength={100} placeholder="Keluarga, teman kantor, tim..." />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="create-group-description">Deskripsi (opsional)</Label>
            <Textarea id="create-group-description" name="description" maxLength={2000} />
          </div>
          {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
          <div className="flex justify-end"><SubmitButton>Buat grup</SubmitButton></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
