import { boxMean, colourHistogram, colourIndices, connectedRegions } from "./refineMask";

// Running the segmentation model again on its own cutout finds nothing new, so this second pass
// uses colour alone: leftovers such as hangers rarely share the colours of the garment.

const WORK_SIDE = 800;

// Below this share of the garment's pixels a colour counts as foreign to it.
const FOREIGN_COLOUR = 6e-4;

// Distances from the outline that are tried for the middle of the garment, relative to its size.
const CORE_DEPTHS = [0.12, 0.09, 0.06, 0.04];
const MIN_CORE_SHARE = 0.12;

// Largest colour difference (0–255) between neighbouring pixels that still counts as shading.
const SMOOTH_STEP = 5;

/**
 * Removes leftovers from a cutout, directly on its canvas: parts along the outline whose colour
 * doesn't occur in the middle of the garment. Buttons and prints inside the garment are kept, but
 * a trim in another colour is removed too, so the user must be able to undo it.
 * Returns false when there was nothing to remove.
 */
export function removeLeftovers(canvas: HTMLCanvasElement): boolean {
  const scale = Math.min(1, WORK_SIDE / Math.max(canvas.width, canvas.height));
  const width = Math.round(canvas.width * scale);
  const height = Math.round(canvas.height * scale);
  const work = document.createElement("canvas");
  work.width = width;
  work.height = height;
  const workCtx = work.getContext("2d", { willReadFrequently: true });
  const ctx = canvas.getContext("2d");
  if (!workCtx || !ctx) throw new Error("Canvas is not available");

  workCtx.drawImage(canvas, 0, 0, width, height);
  const image = workCtx.getImageData(0, 0, width, height);
  const leftovers = findLeftovers(image);
  if (!leftovers) return false;

  for (let i = 0; i < leftovers.length; i++) image.data[i * 4 + 3] = leftovers[i] * 255;
  workCtx.putImageData(image, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(work, 0, 0, canvas.width, canvas.height);
  ctx.restore();
  return true;
}

/** Returns 1 for every pixel to remove, or null when the cutout is already clean. */
function findLeftovers(image: ImageData): Float32Array | null {
  const { data, width, height } = image;
  const size = Math.max(width, height);
  const visible = new Float32Array(width * height).map((_, i) => Number(data[i * 4 + 3] > 127));
  const visibleCount = visible.reduce((sum, v) => sum + v, 0);

  // The middle of the garment, as far from the outline as its shape allows: a leftover can be
  // wide enough to look like garment to a shallower search.
  let core: Float32Array | null = null;
  for (const depth of CORE_DEPTHS) {
    const inner = boxMean(visible, width, height, Math.round(size * depth)).map((mean) => Number(mean > 0.995));
    if (inner.reduce((sum, v) => sum + v, 0) >= visibleCount * MIN_CORE_SHARE) {
      core = inner;
      break;
    }
  }
  if (!core) return null; // too narrow to learn its colours

  const colours = colourIndices(image);
  const garmentColours = colourHistogram(colours, core);
  // Averaged over a few pixels, so single odd pixels don't leave holes or islands.
  const matching = boxMean(
    visible.map((v, i) => Number(v > 0 && garmentColours[colours[i]] > FOREIGN_COLOUR)),
    width, height, Math.max(1, Math.round(size * 0.006)),
  );
  const connected = spreadSmoothly(image, core, visible);
  const garment = boxMean(
    visible.map((v, i) => Number(v > 0 && (connected[i] > 0 || matching[i] > 0.5))),
    width, height, 1,
  ).map((mean) => Number(mean > 0.5));

  // Only foreign areas that reach the outline are leftovers. Inside the garment they are details.
  const outside = boxMean(visible.map((v) => 1 - v), width, height, 1);
  const foreign = connectedRegions(visible.map((v, i) => Number(v > 0 && !garment[i])), width, height);
  // Thin slivers along the outline are mostly the garment's own shaded edge, so they stay.
  const thickness = boxMean(
    Float32Array.from(foreign.labels, (label) => Number(label >= 0)),
    width, height, Math.max(2, Math.round(size * 0.006)),
  );
  const reachesOutline = new Set<number>();
  const isThick = new Set<number>();
  foreign.labels.forEach((label, i) => {
    if (label < 0) return;
    if (outside[i] > 0 || isOnBorder(i, width, height)) reachesOutline.add(label);
    if (thickness[i] > 0.95) isThick.add(label);
  });
  const removed = Float32Array.from(foreign.labels, (label) => Number(reachesOutline.has(label) && isThick.has(label)));

  // Thin remains in the garment's colour go too when most of what surrounded them was foreign,
  // e.g. dark gaps between the wires of a hanger.
  const thinRadius = Math.max(2, Math.round(size * 0.016));
  const kept = visible.map((v, i) => Number(v > 0 && !removed[i]));
  const solid = boxMean(kept, width, height, thinRadius).map((mean) => Number(mean > 0.995));
  const body = boxMean(solid, width, height, thinRadius + 1);
  const removedNearby = boxMean(removed, width, height, Math.round(size * 0.03));
  for (let i = 0; i < kept.length; i++) {
    if (kept[i] && body[i] <= 0 && removedNearby[i] > 0.25) removed[i] = 1;
  }

  // Pieces that lost their connection to the garment. Pairs such as shoes survive, being similar in size.
  const parts = connectedRegions(visible.map((v, i) => Number(v > 0 && !removed[i])), width, height);
  const largest = parts.regions.reduce((max, region) => Math.max(max, region.size), 0);
  parts.labels.forEach((label, i) => {
    if (label >= 0 && parts.regions[label].size < largest * 0.15) removed[i] = 1;
  });

  const removedCount = removed.reduce((sum, v) => sum + v, 0);
  if (removedCount < visibleCount * 0.0005) return null;

  // Grown by a pixel to take the half-transparent rim of each leftover along, but not into the garment.
  const grown = boxMean(removed, width, height, 1);
  return grown.map((near, i) => Number(removed[i] > 0 || (near > 0 && visible[i] === 0)));
}

/**
 * Extends the middle of the garment to everything reachable without crossing a hard edge. Fabric
 * darkens gradually towards its folds, so shaded parts are reached although their colour differs.
 */
function spreadSmoothly({ data, width, height }: ImageData, start: Float32Array, visible: Float32Array): Float32Array {
  // Slightly blurred, so that the weave and camera noise don't look like edges.
  const channels = [0, 1, 2].map((c) => boxMean(visible.map((_, i) => data[i * 4 + c]), width, height, 1));
  const reached = Float32Array.from(start);
  const queue = new Int32Array(reached.length);
  let head = 0;
  let tail = 0;
  reached.forEach((value, i) => { if (value) queue[tail++] = i; });

  while (head < tail) {
    const i = queue[head++];
    const x = i % width;
    for (const next of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
      if (next < 0 || next >= reached.length || reached[next] || !visible[next]) continue;
      if (channels.some((channel) => Math.abs(channel[next] - channel[i]) > SMOOTH_STEP)) continue;
      reached[next] = 1;
      queue[tail++] = next;
    }
  }
  return reached;
}

function isOnBorder(i: number, width: number, height: number): boolean {
  const x = i % width;
  return x === 0 || x === width - 1 || i < width || i >= width * (height - 1);
}
