// Runs in the BROWSER. Phone photos are often 3–8 MB and 4000+ pixels wide.
// shrink them to max 1600 px and save as JPEG before anything is sent:
// faster uploads, faster AI, less storage. (It also turns iPhone HEIC photos into JPEG.)
export async function shrinkImage(file: File, maxSide = 1600, quality = 0.85): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  // Draw the photo onto an invisible canvas at the new size…
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.fillStyle = "#ffffff"; // PNGs with transparency get a white background
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  // …and export it as a JPEG file.
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) return file;
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}

// Turns base64 text (what Gemini sends back) into a File the form can upload.
export function base64ToFile(data: string, mimeType: string): File {
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const ext = mimeType === "image/png" ? "png" : "jpg";
  return new File([bytes], `neat.${ext}`, { type: mimeType });
}