// Turns the rough, blurry prediction of the segmentation model into a clean cutout mask.
//
// The model is good at finding the garment but unsure about large plain areas and exact edges.
// The photo itself fills that gap: the confident areas show which colours belong to the garment
// and which to the background, and that decides the uncertain pixels.

type Mask = Float32Array; // one value per pixel, 0 = background, 1 = garment

type Photo = {
  /** RGBA bytes, as returned by getImageData. */
  data: Uint8ClampedArray;
  width: number;
  height: number;
};

const REFINE_PASSES = 3;

// Weight of the model's opinion against the colour evidence. The model stays dominant, so a
// background that happens to share the garment's colour isn't pulled in.
const MODEL_WEIGHT = 1.3;
const COLOUR_WEIGHT = 0.8;

// Colours are grouped into 16 steps per channel.
const COLOUR_STEPS = 16;

// Below this share of the garment's pixels a colour counts as foreign to it.
const FOREIGN_COLOUR = 3e-4;

/**
 * Refines a predicted mask using the photo it was made from.
 * `predicted` must have one value (0–1) per pixel of the photo.
 */
export function refineMask(photo: Photo, predicted: Mask): Mask {
  const { width, height } = photo;
  const size = Math.max(width, height);
  const colours = colourIndices(photo);
  const brightness = brightnessOf(photo);

  // Colour evidence only counts close to the predicted garment, not across the whole room.
  const nearGarment = boxMean(predicted.map((p) => Number(p > 0.5)), width, height, Math.round(size * 0.025));

  let mask = predicted;
  for (let pass = 0; pass < REFINE_PASSES; pass++) {
    const garment = colourHistogram(colours, mask.map((m) => (m > 0.7 ? m : 0)));
    const background = colourHistogram(colours, mask.map((m) => (m < 0.2 ? 1 - m : 0)));

    const combined = predicted.map((p, i) => {
      if (nearGarment[i] <= 0) return 0;
      const evidence = Math.log(garment[colours[i]] / background[colours[i]]);
      return sigmoid(MODEL_WEIGHT * logit(clamp(p, 0.03, 0.97)) + COLOUR_WEIGHT * clamp(evidence, -4, 4));
    });
    mask = alignToEdges(brightness, combined, width, height, Math.max(2, Math.round(size * 0.008)));
  }

  removeForeignThinParts(mask, colours, width, height);
  removeSpecks(mask, width, height);

  // A steep ramp keeps edges soft for a pixel or two without leaving a haze around them.
  return mask.map((m) => clamp((m - 0.35) / 0.4, 0, 1));
}

/**
 * Removes thin parts whose colour doesn't occur in the garment, such as hanger wires and string.
 * Straps and ties normally share the garment's colour and are kept.
 */
function removeForeignThinParts(mask: Mask, colours: Uint16Array, width: number, height: number) {
  const radius = Math.max(2, Math.round(Math.max(width, height) * 0.016));
  // Shrinking the mask erases thin parts; growing it back restores only the solid ones.
  const solid = mask.map((m) => Number(m > 0.5));
  const shrunk = boxMean(solid, width, height, radius).map((mean) => Number(mean > 0.995));
  const body = boxMean(shrunk, width, height, radius + 1);
  const bodyColours = colourHistogram(colours, shrunk);

  for (let i = 0; i < mask.length; i++) {
    if (body[i] <= 0 && bodyColours[colours[i]] < FOREIGN_COLOUR) mask[i] = 0;
  }
}

/** Drops small loose fragments and fills pinholes. Pairs such as shoes survive, being similar in size. */
function removeSpecks(mask: Mask, width: number, height: number) {
  const parts = connectedRegions(mask.map((m) => Number(m > 0.4)), width, height);
  const largest = parts.regions.reduce((max, region) => Math.max(max, region.size), 0);

  const kept = Float32Array.from(parts.labels, (label) =>
    Number(label >= 0 && parts.regions[label].size > largest * 0.15),
  );
  // One pixel wider than the kept parts, to preserve their soft edge.
  const keptWithEdge = boxMean(kept, width, height, 1);

  const gaps = connectedRegions(mask.map((m) => Number(m <= 0.6)), width, height);
  for (let i = 0; i < mask.length; i++) {
    if (keptWithEdge[i] <= 0) mask[i] = 0;
    const gap = gaps.regions[gaps.labels[i]];
    if (gap && !gap.touchesBorder && gap.size < largest * 0.01) mask[i] = 1;
  }
}

/**
 * Guided filter (He et al., 2010): smooths the mask while making its edges follow the edges
 * visible in the photo.
 */
function alignToEdges(guide: Float32Array, mask: Mask, width: number, height: number, radius: number): Mask {
  const mean = (values: Float32Array) => boxMean(values, width, height, radius);
  const guideMean = mean(guide);
  const maskMean = mean(mask);
  const guideSquareMean = mean(guide.map((g) => g * g));
  const productMean = mean(guide.map((g, i) => g * mask[i]));

  const slope = guide.map((_, i) => {
    const variance = guideSquareMean[i] - guideMean[i] ** 2;
    return (productMean[i] - guideMean[i] * maskMean[i]) / (variance + 1e-3);
  });
  const offset = slope.map((a, i) => maskMean[i] - a * guideMean[i]);

  const slopeMean = mean(slope);
  const offsetMean = mean(offset);
  return guide.map((g, i) => clamp(slopeMean[i] * g + offsetMean[i], 0, 1));
}

/** Share of each colour among the weighted pixels, blurred so that similar shades support each other. */
export function colourHistogram(colours: Uint16Array, weights: Float32Array): Float32Array {
  let histogram = new Float32Array(COLOUR_STEPS ** 3);
  let total = 0;
  for (let i = 0; i < colours.length; i++) {
    histogram[colours[i]] += weights[i];
    total += weights[i];
  }
  for (const stride of [1, COLOUR_STEPS, COLOUR_STEPS ** 2]) {
    histogram = histogram.map((value, i, all) => {
      const step = Math.floor(i / stride) % COLOUR_STEPS;
      const darker = step > 0 ? all[i - stride] : value;
      const lighter = step < COLOUR_STEPS - 1 ? all[i + stride] : value;
      return 0.5 * value + 0.25 * (darker + lighter);
    });
  }
  // The small constant avoids dividing by zero for colours that never occur.
  return histogram.map((value) => value / (total || 1) + 2e-5);
}

export function colourIndices({ data }: Photo): Uint16Array {
  const indices = new Uint16Array(data.length / 4);
  for (let i = 0; i < indices.length; i++) {
    indices[i] =
      (data[i * 4] >> 4) * COLOUR_STEPS ** 2 + (data[i * 4 + 1] >> 4) * COLOUR_STEPS + (data[i * 4 + 2] >> 4);
  }
  return indices;
}

function brightnessOf({ data }: Photo): Float32Array {
  const brightness = new Float32Array(data.length / 4);
  for (let i = 0; i < brightness.length; i++) {
    brightness[i] = (0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2]) / 255;
  }
  return brightness;
}

type Region = { size: number; touchesBorder: boolean };

/** Labels groups of adjacent non-zero pixels. Pixels outside any group get the label -1. */
export function connectedRegions(on: Float32Array, width: number, height: number) {
  const labels = new Int32Array(on.length).fill(-1);
  const regions: Region[] = [];
  const queue = new Int32Array(on.length);

  for (let start = 0; start < on.length; start++) {
    if (!on[start] || labels[start] >= 0) continue;
    const label = regions.length;
    let head = 0;
    let tail = 0;
    let touchesBorder = false;

    const visit = (i: number) => {
      if (!on[i] || labels[i] >= 0) return;
      labels[i] = label;
      queue[tail++] = i;
    };
    visit(start);
    while (head < tail) {
      const i = queue[head++];
      const x = i % width;
      const y = Math.floor(i / width);
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) touchesBorder = true;
      if (x > 0) visit(i - 1);
      if (x < width - 1) visit(i + 1);
      if (y > 0) visit(i - width);
      if (y < height - 1) visit(i + width);
    }
    regions.push({ size: tail, touchesBorder });
  }
  return { labels, regions };
}

/** Average over a square window around each pixel. A running sum keeps the cost independent of the radius. */
export function boxMean(values: Float32Array, width: number, height: number, radius: number): Float32Array {
  const rows = new Float32Array(values.length);
  const result = new Float32Array(values.length);
  for (let y = 0; y < height; y++) slidingMean(values, rows, y * width, 1, width, radius);
  for (let x = 0; x < width; x++) slidingMean(rows, result, x, width, height, radius);
  return result;
}

function slidingMean(
  from: Float32Array, to: Float32Array, start: number, stride: number, length: number, radius: number,
) {
  let sum = 0;
  let count = 0;
  for (let i = -radius; i < length; i++) {
    const entering = i + radius;
    const leaving = i - radius - 1;
    if (entering < length) {
      sum += from[start + entering * stride];
      count++;
    }
    if (leaving >= 0) {
      sum -= from[start + leaving * stride];
      count--;
    }
    if (i >= 0) to[start + i * stride] = sum / count;
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

function logit(p: number): number {
  return Math.log(p / (1 - p));
}
