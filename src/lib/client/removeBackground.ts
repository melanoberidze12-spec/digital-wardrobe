import type { InferenceSession } from "onnxruntime-web/wasm";
import { refineMask } from "./refineMask";

// Free background removal that runs entirely in the browser: the photo is never sent anywhere.
// Model: U²-Net-p (Apache-2.0), chosen over larger models because 4.6 MB is realistic on a phone.
const MODEL_URL = "/models/u2netp.onnx";
const MODEL_SIZE = 320;

// Long side of the image the mask is refined on: enough for clean edges, small enough to take
// a fraction of a second on a phone.
const REFINE_SIDE = 800;

// Channel statistics of the ImageNet data the model was trained with.
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

// Cutouts are saved with transparency, which compresses far worse than JPEG. This limit keeps
// uploads below the 4.5 MB request limit of the hosting platform.
const MAX_CUTOUT_SIDE = 1200;

// Pixels below this alpha (0–255) are invisible residue and count as empty.
const EMPTY_ALPHA = 16;

let sessionPromise: Promise<InferenceSession> | null = null;

/** Loads the runtime and model on first use, so visitors who never add a photo don't download them. */
function loadModel(): Promise<InferenceSession> {
  sessionPromise ??= (async () => {
    const ort = await import("onnxruntime-web/wasm");
    // Multi-threading needs cross-origin isolation headers, which would block the signed photo URLs.
    ort.env.wasm.numThreads = 1;
    return ort.InferenceSession.create(MODEL_URL);
  })().catch((err) => {
    sessionPromise = null; // a dropped connection shouldn't disable the feature until reload
    throw err;
  });
  return sessionPromise;
}

/**
 * Cuts the garment out of a photo without redrawing it.
 * Returns a tightly cropped image with a transparent background; throws if nothing was found.
 */
export async function removeBackground(photo: File): Promise<File> {
  const session = await loadModel();
  const bitmap = await createImageBitmap(photo);
  try {
    const prediction = await predictMask(session, bitmap);
    const mask = sharpenMask(bitmap, prediction);

    const scale = Math.min(1, MAX_CUTOUT_SIDE / Math.max(bitmap.width, bitmap.height));
    const { canvas, ctx } = createCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    // "destination-in" keeps the photo only where the mask is opaque.
    ctx.globalCompositeOperation = "destination-in";
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(mask, 0, 0, canvas.width, canvas.height);

    return await cropToContent(canvas, "cutout");
  } finally {
    bitmap.close();
  }
}

/** Crops the empty margin of an already transparent image, so garments fill the space they are given. */
export async function trimTransparentEdges(image: File): Promise<File> {
  const bitmap = await createImageBitmap(image);
  const { canvas, ctx } = createCanvas(bitmap.width, bitmap.height);
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  return cropToContent(canvas, "neat");
}

/** Refines the prediction against the photo and returns a canvas whose alpha channel is the final mask. */
function sharpenMask(bitmap: ImageBitmap, prediction: HTMLCanvasElement): HTMLCanvasElement {
  const scale = Math.min(1, REFINE_SIDE / Math.max(bitmap.width, bitmap.height));
  const { canvas, ctx } = createCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  const { width, height } = canvas;

  ctx.drawImage(prediction, 0, 0, width, height);
  const enlarged = ctx.getImageData(0, 0, width, height).data;
  const predicted = new Float32Array(width * height).map((_, i) => enlarged[i * 4] / 255);

  ctx.drawImage(bitmap, 0, 0, width, height);
  const photo = ctx.getImageData(0, 0, width, height);
  const refined = refineMask(photo, predicted);
  for (let i = 0; i < refined.length; i++) photo.data[i * 4 + 3] = refined[i] * 255;
  ctx.putImageData(photo, 0, 0);
  return canvas;
}

/** Runs the model and returns its prediction as a small greyscale canvas: white is garment. */
async function predictMask(session: InferenceSession, bitmap: ImageBitmap): Promise<HTMLCanvasElement> {
  const { Tensor } = await import("onnxruntime-web/wasm");
  const pixelCount = MODEL_SIZE * MODEL_SIZE;
  const { canvas, ctx } = createCanvas(MODEL_SIZE, MODEL_SIZE);
  ctx.drawImage(bitmap, 0, 0, MODEL_SIZE, MODEL_SIZE);
  const image = ctx.getImageData(0, 0, MODEL_SIZE, MODEL_SIZE);

  // The model expects all red values first, then green, then blue.
  const input = new Float32Array(3 * pixelCount);
  for (let i = 0; i < pixelCount; i++) {
    for (let c = 0; c < 3; c++) {
      input[c * pixelCount + i] = (image.data[i * 4 + c] / 255 - MEAN[c]) / STD[c];
    }
  }

  const output = await session.run({
    [session.inputNames[0]]: new Tensor("float32", input, [1, 3, MODEL_SIZE, MODEL_SIZE]),
  });
  const prediction = output[session.outputNames[0]].data as Float32Array;

  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < pixelCount; i++) {
    min = Math.min(min, prediction[i]);
    max = Math.max(max, prediction[i]);
  }
  const range = max - min || 1;
  for (let i = 0; i < pixelCount; i++) {
    const confidence = (prediction[i] - min) / range;
    image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = confidence * 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

async function cropToContent(source: HTMLCanvasElement, name: string): Promise<File> {
  const { width, height } = source;
  const { data } = context2d(source).getImageData(0, 0, width, height);

  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < EMPTY_ALPHA) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) throw new Error("No garment found in the photo");

  const { canvas, ctx } = createCanvas(right - left + 1, bottom - top + 1);
  ctx.drawImage(source, -left, -top);

  // Browsers that can't encode WebP return a PNG instead, so the file type comes from the result.
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.9));
  if (!blob) throw new Error("The cutout could not be encoded");
  return new File([blob], `${name}.${blob.type === "image/webp" ? "webp" : "png"}`, { type: blob.type });
}

function createCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: context2d(canvas) };
}

function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas is not available");
  return ctx;
}
