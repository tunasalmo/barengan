"use client";

import { Paperclip } from "lucide-react";
import { useState } from "react";
import { getProofUrlAction } from "@/app/actions/proofs";
import { Button } from "@/components/ui/button";

export function ProofButton({ path, label = "Bukti" }: { path: string; label?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function open() {
    setBusy(true);
    setError(null);
    const res = await getProofUrlAction(path);
    setBusy(false);
    if (res.url) window.open(res.url, "_blank", "noopener");
    else setError(res.error);
  }

  return (
    <span className="inline-flex flex-col items-end gap-0.5">
      <Button type="button" variant="ghost" size="sm" onClick={open} disabled={busy}>
        <Paperclip /> {busy ? "Memuat…" : label}
      </Button>
      {error ? <span className="text-xs text-danger">{error}</span> : null}
    </span>
  );
}