"use client";

import { useEffect, useState } from "react";
import { useFormState } from "react-dom";
import { Archive, Settings } from "lucide-react";
import {
  groupOperationAction,
  updateGroupAction,
  type GroupActionState,
} from "@/app/actions/groups";
import { GroupPhotoUploader } from "@/components/groups/group-photo-uploader";
import { SubmitButton } from "@/components/auth/submit-button";
import { RefreshButton, useRefreshTransition } from "@/components/refresh-feedback";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: GroupActionState = { error: null };

export function GroupSettingsSidebar({
  groupId,
  name,
  description,
  photoUrl,
}: {
  groupId: string;
  name: string;
  description: string;
  photoUrl: string | null;
}) {
  const { isRefreshing, refresh } = useRefreshTransition();
  const [open, setOpen] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [editState, update] = useFormState(updateGroupAction, initial);
  const [operationState, operate] = useFormState(groupOperationAction, initial);

  useEffect(() => {
    if (editState.ok || operationState.ok) refresh();
  }, [editState, operationState, refresh]);

  function archiveGroup() {
    const formData = new FormData();
    formData.set("group_id", groupId);
    formData.set("op", "archive");
    operate(formData);
    setConfirmArchive(false);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <RefreshButton
            type="button"
            size="icon"
            variant="ghost"
            isRefreshing={isRefreshing}
            aria-label={isRefreshing ? "Memperbarui grup" : "Pengaturan grup"}
          >
            <Settings aria-hidden />
          </RefreshButton>
        </DialogTrigger>
        <DialogContent className="left-auto right-0 top-0 h-dvh max-h-dvh w-full max-w-none translate-x-0 translate-y-0 gap-0 rounded-none border-y-0 border-r-0 p-0 sm:w-[26rem] sm:rounded-l-card">
          <div className="flex flex-col gap-6 overflow-y-auto overscroll-auto p-6 pt-14">
            <DialogHeader>
              <DialogTitle>Pengaturan grup</DialogTitle>
              <DialogDescription>Ubah informasi dan foto grup atau arsipkan grup ini.</DialogDescription>
            </DialogHeader>

            <form action={update} className="flex flex-col gap-4">
              <input type="hidden" name="group_id" value={groupId} />
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`group-name-${groupId}`}>Nama grup</Label>
                <Input id={`group-name-${groupId}`} name="name" required maxLength={100} defaultValue={name} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`group-description-${groupId}`}>Deskripsi</Label>
                <Textarea id={`group-description-${groupId}`} name="description" maxLength={2000} defaultValue={description} />
              </div>
              {editState.error ? <p className="text-sm text-danger">{editState.error}</p> : null}
              {editState.ok ? <p className="text-sm text-primary-dark">Perubahan grup tersimpan.</p> : null}
              <div className="flex justify-end">
                <SubmitButton size="sm" loading={isRefreshing} loadingText="Memperbarui…">Simpan perubahan</SubmitButton>
              </div>
            </form>

            <section className="flex flex-col items-center gap-4 border-t border-line pt-5">
              <h3 className="self-start text-sm font-semibold text-ink">Foto grup</h3>
              <GroupPhotoUploader groupId={groupId} groupName={name} photoUrl={photoUrl} />
            </section>

            <section className="flex flex-col gap-3 border-t border-line pt-5">
              <div>
                <h3 className="text-sm font-semibold text-ink">Arsipkan grup</h3>
                <p className="mt-1 text-xs text-ink-soft">
                  Grup tidak lagi menerima anggota baru. Plan yang ada tetap dapat diakses anggotanya.
                </p>
              </div>
              {operationState.error ? <p className="text-sm text-danger">{operationState.error}</p> : null}
              <RefreshButton type="button" variant="danger" size="sm" isRefreshing={isRefreshing} onClick={() => setConfirmArchive(true)}>
                <Archive /> Arsipkan grup
              </RefreshButton>
            </section>
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={confirmArchive}
        onOpenChange={setConfirmArchive}
        title="Arsipkan grup?"
        description="Grup tidak lagi menerima anggota baru. Plan yang ada tetap dapat diakses anggotanya."
        confirmLabel="Arsipkan"
        onConfirm={archiveGroup}
      />
    </>
  );
}
