"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { removeAvatarAction, updateAvatarAction } from "@/app/actions/misc";
import { AvatarCropDialog } from "@/components/profile/avatar-crop-dialog";
import { useRefreshTransition } from "@/components/refresh-feedback";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AVATAR_MAX_BYTES, AVATAR_MIME } from "@/lib/avatar";
import { cn, initials } from "@/lib/utils";

export function AvatarUploader({ name, avatarUrl }: { name: string; avatarUrl: string | null }) {
  const { isRefreshing, refresh } = useRefreshTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const revokeRef = useRef<string[]>([]);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploading, startUpload] = useTransition();
  const [removing, setRemoving] = useState(false);
  const [busyConfirm, setBusyConfirm] = useState(false);

  useEffect(
    () => () => {
      revokeRef.current.forEach((u) => URL.revokeObjectURL(u));
    },
    [],
  );

  function keepObjectUrl(url: string): string {
    revokeRef.current.push(url);
    return url;
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!AVATAR_MIME.includes(file.type as (typeof AVATAR_MIME)[number])) {
      setError("Format foto harus JPG, PNG, atau WebP.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    if (file.size > AVATAR_MAX_BYTES) {
      setError("Ukuran foto maksimal 2 MB.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    setCropSrc(keepObjectUrl(URL.createObjectURL(file)));
    setCropOpen(true);
    if (inputRef.current) inputRef.current.value = "";
  }

  function onCloseCrop(v: boolean) {
    setCropOpen(v);
    if (!v && cropSrc) {
      URL.revokeObjectURL(cropSrc);
      setCropSrc(null);
    }
  }

  function onConfirm(file: File) {
    const fd = new FormData();
    fd.append("avatar", file);

    setCropSrc(null);
    setCropOpen(false);
    setBusyConfirm(true);
    startUpload(async () => {
      try {
        const res = await updateAvatarAction(fd);
        if (res.error) {
          setError(res.error);
        } else {
          setError(null);
          refresh();
        }
      } catch (actionError) {
        setError(actionError instanceof Error ? actionError.message : "Gagal mengunggah foto profil.");
      } finally {
        setBusyConfirm(false);
      }
    });
  }

  async function onRemove() {
    setError(null);
    setRemoving(true);
    try {
      const res = await removeAvatarAction();
      if (res.error) {
        setError(res.error);
      } else {
        refresh();
      }
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Gagal menghapus foto profil.");
    } finally {
      setRemoving(false);
    }
  }

  const busy = uploading || removing || isRefreshing;

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        aria-label="Ubah foto profil"
        className="group relative size-24 shrink-0 overflow-hidden rounded-full border border-line bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-wait"
      >
        <Avatar className="size-24 border-0">
          {avatarUrl ? <AvatarImage src={avatarUrl} alt={name} /> : null}
          <AvatarFallback className="text-2xl">{initials(name)}</AvatarFallback>
        </Avatar>
        <span
          className={cn(
            "absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-ink/60 text-white transition-opacity",
            busy ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100",
          )}
        >
          {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Camera className="size-5" aria-hidden />}
          <span className="text-[10px] font-medium">
            {busy ? (removing ? "Menghapus…" : "Mengunggah…") : "Ubah foto"}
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

      {avatarUrl ? (
        <button
          type="button"
          onClick={onRemove}
          disabled={busy}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-danger hover:bg-danger-soft disabled:opacity-50"
        >
          {removing ? <Loader2 className="size-3 animate-spin" aria-hidden /> : <Trash2 className="size-3" aria-hidden />}
          {removing ? "Menghapus…" : "Hapus foto"}
        </button>
      ) : null}

      {error ? <p className="max-w-[10rem] text-center text-xs text-danger">{error}</p> : null}

      <AvatarCropDialog
        open={cropOpen}
        onOpenChange={onCloseCrop}
        src={cropSrc}
        name={name}
        busy={busyConfirm}
        onConfirm={onConfirm}
      />
    </div>
  );
}