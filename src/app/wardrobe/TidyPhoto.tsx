"use client";

import { useEffect, useRef, useState } from "react";
import Sheet from "@/components/Sheet";
import { trimTransparentEdges } from "@/lib/client/removeBackground";
import { removeLeftovers } from "@/lib/client/tidyCutout";

// Diameters in screen pixels, so the eraser feels the same for every photo size.
const BRUSHES = [
  { label: "Small", size: 12 },
  { label: "Medium", size: 26 },
  { label: "Large", size: 52 },
];
// Every step keeps a full copy of the picture (about 4 MB), which adds up on a phone.
const MAX_UNDO_STEPS = 8;

type TidyPhotoProps = {
  photo: File;
  onDone: (tidied: File) => void;
  onClose: () => void;
};

/** Screen for removing what is left of the background: automatically by colour, or by rubbing it out. */
export default function TidyPhoto({ photo, onDone, onClose }: TidyPhotoProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const history = useRef<ImageData[]>([]);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const [steps, setSteps] = useState(0);
  const [brush, setBrush] = useState(26);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    createImageBitmap(photo).then((bitmap) => {
      const el = canvas.current;
      if (!cancelled && el) {
        el.width = bitmap.width;
        el.height = bitmap.height;
        el.getContext("2d", { willReadFrequently: true })?.drawImage(bitmap, 0, 0);
        setReady(true);
      }
      bitmap.close();
    }).catch((err) => {
      console.error("The photo could not be opened:", err);
      if (!cancelled) setMessage("This photo can't be opened.");
    });
    return () => { cancelled = true; };
  }, [photo]);

  function remember() {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    history.current = [...history.current, ctx.getImageData(0, 0, el.width, el.height)].slice(-MAX_UNDO_STEPS);
    setSteps(history.current.length);
  }

  function undo() {
    const previous = history.current.pop();
    if (previous) canvas.current?.getContext("2d")?.putImageData(previous, 0, 0);
    setSteps(history.current.length);
    setMessage(null);
  }

  function removeMore() {
    const el = canvas.current;
    if (!el) return;
    remember();
    if (removeLeftovers(el)) {
      setMessage("Look at the edges. If too much is gone, tap Undo.");
    } else {
      undo();
      setMessage("Nothing more found. Rub over what's left with your finger.");
    }
  }

  function eraseTo(e: React.PointerEvent<HTMLCanvasElement>) {
    const el = e.currentTarget;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const rect = el.getBoundingClientRect();
    const scale = el.width / rect.width;
    const point = { x: (e.clientX - rect.left) * scale, y: (e.clientY - rect.top) * scale };
    const from = lastPoint.current ?? point;

    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineCap = "round";
    ctx.lineWidth = brush * scale;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
    ctx.restore();
    lastPoint.current = point;
  }

  async function finish() {
    const el = canvas.current;
    if (!el) return;
    setBusy(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) => el.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("The picture could not be encoded");
      onDone(await trimTransparentEdges(new File([blob], "cutout.png", { type: blob.type })));
    } catch (err) {
      console.error("Tidying up failed:", err);
      setMessage("Couldn't use this picture. Tap Undo and try again.");
      setBusy(false);
    }
  }

  const option = "rounded-xl px-4 py-2.5 font-medium ring-1 ring-stone-300 hover:bg-white disabled:opacity-40";
  return (
    <Sheet title="Tidy up" onClose={onClose}>
      <p aria-live="polite" className="min-h-10 text-sm text-stone-600">
        {message ?? "Tap Remove more, or rub over the leftovers with your finger."}
      </p>
      {/* The checked pattern makes white leftovers visible too. */}
      <div className="mt-2 flex justify-center rounded-2xl p-3 [background:repeating-conic-gradient(var(--color-stone-300)_0_25%,var(--color-stone-200)_0_50%)_0_0/20px_20px]">
        <canvas
          ref={canvas}
          role="img"
          aria-label="Photo to tidy up"
          onPointerDown={(e) => {
            if (!ready || !e.isPrimary) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            remember();
            setMessage(null);
            lastPoint.current = null;
            eraseTo(e);
          }}
          onPointerMove={(e) => { if (lastPoint.current && e.isPrimary) eraseTo(e); }}
          onPointerUp={() => { lastPoint.current = null; }}
          onPointerCancel={() => { lastPoint.current = null; }}
          // Without touch-none a downward stroke would scroll the panel instead of erasing.
          className="max-h-[46dvh] max-w-full cursor-crosshair touch-none"
        />
      </div>

      <div role="group" aria-label="Eraser size" className="mt-4 flex items-center justify-center gap-2">
        {BRUSHES.map(({ label, size }) => (
          <button key={size} type="button" aria-label={`${label} eraser`} aria-pressed={brush === size} onClick={() => setBrush(size)}
            className={`flex h-14 w-14 items-center justify-center rounded-full ${brush === size ? "ring-2 ring-stone-900" : ""}`}>
            <span className="rounded-full bg-stone-500" style={{ width: size * 0.7, height: size * 0.7 }} />
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <button type="button" onClick={removeMore} disabled={!ready || busy} className={option}>Remove more</button>
        <button type="button" onClick={undo} disabled={steps === 0 || busy} className={option}>Undo</button>
        <button type="button" onClick={finish} disabled={steps === 0 || busy}
          className="col-span-2 rounded-xl bg-stone-900 px-4 py-2.5 font-medium text-white hover:bg-stone-700 disabled:opacity-40">
          {busy ? "One moment…" : "Use this picture"}
        </button>
      </div>
    </Sheet>
  );
}
