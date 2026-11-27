"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useFormState } from "react-dom";
import type { ActionState } from "@/app/actions/plans";
import { uploadProof } from "@/lib/proof";

const initial: ActionState = { error: null };

/**
 * Bungkus useFormState dengan unggah bukti opsional: jika ada file `proof`,
 * unggah dulu ke Storage lalu teruskan path sebagai `proof_path` ke server action.
 */
export function useProofForm(
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>,
  planId: string,
) {
  const [state, formAction] = useFormState(action, initial);
  const [pending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setUploadError(null);
    const fd = new FormData(e.currentTarget);
    const file = fd.get("proof");
    if (file instanceof File && file.size > 0) {
      setUploading(true);
      try {
        const path = await uploadProof(planId, file);
        fd.set("proof_path", path);
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : "Gagal mengunggah bukti.");
        setUploading(false);
        return;
      }
      setUploading(false);
    }
    fd.delete("proof");
    startTransition(() => formAction(fd));
  }

  return { state, handleSubmit, uploading, uploadError, pending };
}