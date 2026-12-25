"use client";

import { useEffect, useRef, useState } from "react";
import Sheet from "@/components/Sheet";
import { iconButton } from "@/components/icons";
import { trimTransparentEdges } from "@/lib/client/removeBackground";
import { removeLeftovers } from "@/lib/client/tidyCutout";

// Diameters in screen pixels, so the eraser feels the same for every photo size
// and becomes finer on the garment when zoomed in.
const BRUSHES = [
  { label: "Small", size: 12 },
  { label: "Medium", size: 26 },
  { label: "Large", size: 52 },
];
// Every step keeps a full copy of the picture (about 4 MB), which adds up on a phone.
const MAX_UNDO_STEPS = 8;

const MAX_ZOOM = 6;
const ZOOM_STEP = 1.6;

// Two fingers never land at exactly the same moment. Erasing waits for this much movement in
// pixels, and a stroke younger than this many milliseconds is taken back when a second finger lands.
const ERASE_AFTER_PX = 6;
const PINCH_GRACE_MS = 300;

type Point = { x: number; y: number };
/** Zoom level and shift of the picture, measured from the centre of its frame. */
type View = { zoom: number; x: number; y: number };
const WHOLE_PICTURE: View = { zoom: 1, x: 0, y: 0 };

type Gesture =
  | { kind: "none" }
  | { kind: "waiting"; start: Point }
  | { kind: "erasing"; last: Point; since: number }
  | { kind: "moving" };

type TidyPhotoProps = {
  photo: File;
  onDone: (tidied: File) => void;
  onClose: () => void;
};

/**
 * Screen for removing what is left of the background: automatically by colour, or by rubbing it out.
 * One finger erases, two fingers zoom and move the picture.
 */
export default function TidyPhoto({ photo, onDone, onClose }: TidyPhotoProps) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const history = useRef<ImageData[]>([]);
  const fingers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture>({ kind: "none" });
  const [view, setView] = useState(WHOLE_PICTURE);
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

  // Trackpads report a pinch as a wheel event with ctrlKey. React's own wheel listener is
  // passive and couldn't stop the browser from zooming the whole page.
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    function onWheel(e: WheelEvent) {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const at = { x: e.clientX, y: e.clientY };
      moveView(at, at, Math.exp(-e.deltaY / 100));
    }
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  /** Zooms by a factor while the spot of the picture under `from` ends up under `to` (screen positions). */
  function moveView(from: Point, to: Point, factor: number) {
    const el = canvas.current;
    const box = frame.current?.getBoundingClientRect();
    if (!el || !box) return;
    const centre = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    const { offsetWidth, offsetHeight } = el;

    setView((v) => {
      const zoom = Math.min(MAX_ZOOM, Math.max(1, v.zoom * factor));
      const shift = (start: number, end: number, old: number, size: number, room: number) => {
        // The picture stops at the edge of the frame, so it can't get lost outside it.
        const limit = Math.max(0, (size * zoom - room) / 2);
        return Math.min(limit, Math.max(-limit, end - ((start - old) / v.zoom) * zoom));
      };
      return {
        zoom,
        x: shift(from.x - centre.x, to.x - centre.x, v.x, offsetWidth, box.width),
        y: shift(from.y - centre.y, to.y - centre.y, v.y, offsetHeight, box.height),
      };
    });
  }

  function zoomBy(factor: number) {
    const box = frame.current?.getBoundingClientRect();
    if (!box) return;
    const centre = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    moveView(centre, centre, factor);
  }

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
      setMessage("Nothing more found. Rub over what's left with one finger.");
    }
  }

  function erase(from: Point, to: Point) {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    // The measured size includes the zoom, so this also converts correctly while zoomed in.
    const rect = el.getBoundingClientRect();
    const scale = el.width / rect.width;

    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineCap = "round";
    ctx.lineWidth = brush * scale;
    ctx.beginPath();
    ctx.moveTo((from.x - rect.left) * scale, (from.y - rect.top) * scale);
    // The tiny offset matters for a tap: browsers skip lines without any length.
    ctx.lineTo((to.x - rect.left) * scale + 0.01, (to.y - rect.top) * scale);
    ctx.stroke();
    ctx.restore();
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!ready || busy || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const point = { x: e.clientX, y: e.clientY };
    fingers.current.set(e.pointerId, point);

    if (fingers.current.size === 1) {
      gesture.current = { kind: "waiting", start: point };
      return;
    }
    const current = gesture.current;
    if (current.kind === "erasing" && e.timeStamp - current.since < PINCH_GRACE_MS) undo();
    gesture.current = { kind: "moving" };
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!fingers.current.has(e.pointerId)) return;
    const point = { x: e.clientX, y: e.clientY };
    const before = pinchOf(fingers.current);
    fingers.current.set(e.pointerId, point);

    const current = gesture.current;
    if (current.kind === "moving") {
      const after = pinchOf(fingers.current);
      if (before && after) moveView(before.middle, after.middle, after.spread / before.spread);
    } else if (current.kind === "erasing") {
      erase(current.last, point);
      gesture.current = { ...current, last: point };
    } else if (current.kind === "waiting" && distance(current.start, point) > ERASE_AFTER_PX) {
      remember();
      setMessage(null);
      erase(current.start, point);
      gesture.current = { kind: "erasing", last: point, since: e.timeStamp };
    }
  }

  function onPointerEnd(e: React.PointerEvent<HTMLDivElement>) {
    if (!fingers.current.delete(e.pointerId)) return;
    const current = gesture.current;
    // A tap without movement removes one dot.
    if (e.type === "pointerup" && current.kind === "waiting") {
      remember();
      setMessage(null);
      erase(current.start, current.start);
    }
    // After a pinch the finger that is lifted last must not start erasing.
    if (fingers.current.size === 0) gesture.current = { kind: "none" };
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
  const zoomButton = `${iconButton} text-2xl disabled:opacity-30`;
  return (
    <Sheet title="Tidy up" onClose={onClose} lockPageZoom>
      <p aria-live="polite" className="min-h-10 text-sm text-stone-600">
        {message ?? "Rub with one finger to erase. Use two fingers to zoom and move."}
      </p>
      {/* The checked pattern makes white leftovers visible too. */}
      <div
        ref={frame}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        // Without touch-none the browser would scroll or zoom the page instead.
        className="relative mt-2 h-[46dvh] cursor-crosshair touch-none overflow-hidden rounded-2xl select-none [background:repeating-conic-gradient(var(--color-stone-300)_0_25%,var(--color-stone-200)_0_50%)_0_0/20px_20px]"
      >
        <canvas
          ref={canvas}
          role="img"
          aria-label="Photo to tidy up"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}
          className="absolute inset-0 m-auto max-h-full max-w-full"
        />
      </div>

      <div className="mt-4 flex items-center justify-between">
        <div role="group" aria-label="Eraser size" className="flex items-center gap-1">
          {BRUSHES.map(({ label, size }) => (
            <button key={size} type="button" aria-label={`${label} eraser`} aria-pressed={brush === size} onClick={() => setBrush(size)}
              className={`flex h-14 w-14 items-center justify-center rounded-full ${brush === size ? "ring-2 ring-stone-900" : ""}`}>
              <span className="rounded-full bg-stone-500" style={{ width: size * 0.7, height: size * 0.7 }} />
            </button>
          ))}
        </div>
        <div role="group" aria-label="Zoom" className="flex items-center">
          <button type="button" aria-label="Zoom out" onClick={() => zoomBy(1 / ZOOM_STEP)} disabled={view.zoom <= 1} className={zoomButton}>−</button>
          <button type="button" aria-label="Zoom in" onClick={() => zoomBy(ZOOM_STEP)} disabled={!ready || view.zoom >= MAX_ZOOM} className={zoomButton}>+</button>
        </div>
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

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Middle point and distance of the first two fingers, or null when fewer are down. */
function pinchOf(fingers: Map<number, Point>): { middle: Point; spread: number } | null {
  const [a, b] = fingers.values();
  if (!a || !b) return null;
  return { middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, spread: Math.max(1, distance(a, b)) };
}
