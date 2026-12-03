"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { updateGroupPhotoAction, type GroupActionState } from "@/app/actions/groups";
import { useRefreshTransition } from "@/components/refresh-feedback";
import { AvatarCropDialog } from "@/components/profile/avatar-crop-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AVATAR_MAX_BYTES, AVATAR_MIME } from "@/lib/avatar";
import { cn, initials } from "@/lib/utils";

const initial: GroupActionState = { error: null };

export function GroupPhotoUploader({
  groupId,
  groupName,
  photoUrl,
}: {
  groupId: string;
  groupName: string;
  photoUrl: string | null;
}) {
  const { isRefreshing, refresh } = useRefreshTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const objectUrls = useRef<string[]>([]);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, startAction] = useTransition();
  const [busyConfirm, setBusyConfirm] = useState(false);
  const [removing, setRemoving] = useState(false);
  const isBusy = busy || busyConfirm || removing || isRefreshing;

  useEffect(
    () => () => objectUrls.current.forEach((url) => URL.revokeObjectURL(url)),
    [],
  );

  function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!AVATAR_MIME.includes(file.type as (typeof AVATAR_MIME)[number])) {
      setError("Format foto harus JPG, PNG, atau WebP.");
      event.target.value = "";
      return;
    }
    if (file.size > AVATAR_MAX_BYTES) {
      setError("Ukuran foto maksimal 2 MB.");
      event.target.value = "";
      return;
    }

    const url = URL.createObjectURL(file);
    objectUrls.current.push(url);
    setCropSrc(url);
    setCropOpen(true);
    event.target.value = "";
  }

  function onCloseCrop(open: boolean) {
    setCropOpen(open);
    if (!open && cropSrc) {
      URL.revokeObjectURL(cropSrc);
      setCropSrc(null);
    }
  }

  function onConfirm(file: File) {
    const formData = new FormData();
    formData.set("group_id", groupId);
    formData.set("photo", file);
    if (cropSrc) URL.revokeObjectURL(cropSrc);
    setCropSrc(null);
    setCropOpen(false);
    setBusyConfirm(true);
    startAction(async () => {
      try {
        const result = await updateGroupPhotoAction(initial, formData);
        setError(result.error);
        if (!result.error) refresh();
      } catch (actionError) {
        setError(actionError instanceof Error ? actionError.message : "Gagal mengunggah foto grup.");
      } finally {
        setBusyConfirm(false);
      }
    });
  }

  function removePhoto() {
    setError(null);
    setRemoving(true);
    const formData = new FormData();
    formData.set("group_id", groupId);
    formData.set("clear_photo", "true");
    startAction(async () => {
      try {
        const result = await updateGroupPhotoAction(initial, formData);
        setError(result.error);
        if (!result.error) refresh();
      } catch (actionError) {
        setError(actionError instanceof Error ? actionError.message : "Gagal menghapus foto grup.");
      } finally {
        setRemoving(false);
      }
    });
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={isBusy}
        aria-label="Ubah foto grup"
        className="group relative size-24 shrink-0 overflow-hidden rounded-full border border-line bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-wait"
      >
        <Avatar className="size-24 border-0">
          {photoUrl ? <AvatarImage src={photoUrl} alt={groupName} /> : null}
          <AvatarFallback className="text-2xl">{initials(groupName)}</AvatarFallback>
        </Avatar>
        <span
          className={cn(
            "absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-ink/60 text-white transition-opacity",
            isBusy ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100",
          )}
        >
          {isBusy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Camera className="size-5" aria-hidden />}
          <span className="text-[10px] font-medium">
            {isBusy ? (removing ? "Menghapus…" : "Mengunggah…") : "Ubah foto"}
          </span>
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={AVATAR_MIME.join(",")}
        className="sr-only"
        onChange={onPick}
      />
      <p className="text-center text-[11px] leading-tight text-ink-soft">JPG, PNG, WebP · maks 2 MB</p>
      {photoUrl ? (
        <button
          type="button"
          onClick={removePhoto}
          disabled={isBusy}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-danger hover:bg-danger-soft disabled:opacity-50"
        >
          <Trash2 className="size-3" aria-hidden /> Hapus foto
        </button>
      ) : null}
      {error ? <p className="max-w-[14rem] text-center text-xs text-danger">{error}</p> : null}
      <AvatarCropDialog
        open={cropOpen}
        onOpenChange={onCloseCrop}
        src={cropSrc}
        name={groupName}
        subject="grup"
        busy={busyConfirm}
        onConfirm={onConfirm}
      />
    </div>
  );
}
