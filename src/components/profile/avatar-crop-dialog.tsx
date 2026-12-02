"use client";
import { useEffect, useRef, useState } from "react";
import { Loader2, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const SIZE = 288; // ukuran area crop di layar (px)
const OUT = 512; // resolusi hasil crop yang disimpan (px)

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  src: string | null;
  name: string;
  subject?: string;
  busy: boolean;
  onConfirm: (file: File) => void;
}

/** Crop foto berbentuk lingkaran: geser untuk memposisikan, slider untuk zoom. */
export function AvatarCropDialog({ open, onOpenChange, src, name, subject = "profil", busy, onConfirm }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);

  const coverScale = (w: number, h: number) => Math.max(SIZE / w, SIZE / h);
  const effScale = (w: number, h: number) => coverScale(w, h) * zoom;
  const clamp = (o: { x: number; y: number }, w: number, h: number, z: number) => {
    const s = coverScale(w, h) * z;
    return {
      x: Math.min(0, Math.max(SIZE - w * s, o.x)),
      y: Math.min(0, Math.max(SIZE - h * s, o.y)),
    };
  };

  useEffect(() => {
    if (!open || !src) return;
    const im = new Image();
    im.onload = () => {
      setImg(im);
      const s = coverScale(im.naturalWidth, im.naturalHeight);
      setDims({ w: im.naturalWidth, h: im.naturalHeight });
      setZoom(1);
      setOffset({
        x: (SIZE - im.naturalWidth * s) / 2,
        y: (SIZE - im.naturalHeight * s) / 2,
      });
    };
    im.onerror = () => {
      setImg(null);
      setDims(null);
    };
    im.src = src;
  }, [open, src]);

  function onPointerDown(e: React.PointerEvent) {
    if (!dims) return;
    drag.current = { sx: e.clientX, sy: e.clientY, ox: offset.x, oy: offset.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!drag.current || !dims) return;
    setOffset(
      clamp(
        { x: drag.current.ox + (e.clientX - drag.current.sx), y: drag.current.oy + (e.clientY - drag.current.sy) },
        dims.w,
        dims.h,
        zoom,
      ),
    );
  }
  function endDrag() {
    drag.current = null;
  }

  function onZoom(v: number) {
    setZoom(v);
    if (dims) {
      const z = v;
      setOffset((o) => clamp(o, dims.w, dims.h, z));
    }
  }

  function confirm() {
    if (!dims || !img || !src) return;
    const im = img;
    const s = effScale(dims.w, dims.h);
    const c = document.createElement("canvas");
    c.width = OUT;
    c.height = OUT;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(im, (0 - offset.x) / s, (0 - offset.y) / s, SIZE / s, SIZE / s, 0, 0, OUT, OUT);
    c.toBlob((blob) => {
      if (!blob) return;
      onConfirm(new File([blob], "avatar.png", { type: "image/png" }));
    }, "image/png");
  }

  const renderW = dims ? dims.w * coverScale(dims.w, dims.h) * zoom : 0;
  const renderH = dims ? dims.h * coverScale(dims.w, dims.h) * zoom : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Atur foto {subject}</DialogTitle>
          <DialogDescription>
            Geser untuk memposisikan, gunakan slider untuk memperbesar. Hasil disimpan persegi.
          </DialogDescription>
        </DialogHeader>

        <div
          ref={containerRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="relative mx-auto size-72 touch-none select-none overflow-hidden rounded-full bg-ink/90"
          role="img"
          aria-label={`Pratinjau area foto ${subject}`}
        >
          {dims ? (
            <img
              src={src ?? undefined}
              alt={name}
              draggable={false}
              className="pointer-events-none absolute max-w-none"
              style={{ left: offset.x, top: offset.y, width: renderW, height: renderH }}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="size-6 animate-spin text-white/70" />
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 rounded-full ring-4 ring-white/80 ring-offset-4 ring-offset-ink/40" />
        </div>

        <div className="flex items-center gap-3">
          <ZoomOut className="size-4 text-ink-soft" aria-hidden />
          <input
            type="range"
            min={1}
            max={4}
            step={0.01}
            value={zoom}
            onChange={(e) => onZoom(Number(e.target.value))}
            aria-label="Perbesar foto"
            className="h-2 w-full cursor-pointer appearance-none rounded-full bg-line"
          />
          <ZoomIn className="size-4 text-ink-soft" aria-hidden />
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
            Batal
          </Button>
          <Button onClick={confirm} disabled={!dims || busy}>
            {busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {busy ? "Mengunggah…" : "Simpan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}