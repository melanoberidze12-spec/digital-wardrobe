import { APP_NAME } from "@/lib/brand";
import type { Category, Item } from "@/lib/types";

// 4:5 is the tallest format that social feeds show uncropped.
const WIDTH = 1080;
const HEIGHT = 1350;
const MARGIN = 70;
const CLOTHES_TOP = 190;
const CLOTHES_BOTTOM = 1190;

const BACKGROUND = "#faf7f2";
const TEXT = "#1c1917";
const LOGO_URL = "/icon.png";

/** Heights relative to a top, so the pieces keep believable proportions to each other. */
const RELATIVE_HEIGHT: Record<Category, number> = {
  scarf: 0.6, outerwear: 1.2, top: 1, dress: 2, bottom: 1.35, shoes: 0.5, bag: 0.7, accessory: 0.45,
};
/** Keeps an outfit of one or two pieces from being blown up. */
const MAX_TOP_HEIGHT = 420;
const GAP = 24;

// What is worn on the body goes in the middle, head to toe. The rest lies next to it.
const BODY: Category[] = ["scarf", "dress", "top", "bottom", "shoes"];
const BESIDE: Category[] = ["outerwear", "bag", "accessory"];

export type PicturePiece = { category: Category; image: ImageBitmap };
export type PictureAssets = { pieces: PicturePiece[]; logo: ImageBitmap };

/** Loads everything the picture needs once, so it can be redrawn quickly when the name changes. */
export async function loadPictureAssets(items: Item[]): Promise<PictureAssets> {
  const [logo, ...images] = await Promise.all([LOGO_URL, ...items.map((item) => item.imageUrl)].map(loadImage));
  return { logo, pieces: items.map(({ category }, i) => ({ category, image: images[i] })) };
}

// Fetched rather than put in an <img>: a photo from another domain would lock the canvas for export.
async function loadImage(url: string): Promise<ImageBitmap> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Photo request failed (${response.status})`);
  return createImageBitmap(await response.blob());
}

/** Draws the outfit as a PNG with the sharer's name above it and the app's logo and name below. */
export async function drawOutfitPicture({ pieces, logo }: PictureAssets, sharedBy: string): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  const font = getComputedStyle(document.body).fontFamily;
  await document.fonts.ready;

  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.imageSmoothingQuality = "high";

  drawTitle(ctx, sharedBy ? `Outfit by ${sharedBy}` : "My outfit", font);
  drawClothes(ctx, pieces);
  drawBrand(ctx, logo, font);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("The picture could not be encoded");
  return new File([blob], "outfit.png", { type: "image/png" });
}

function drawTitle(ctx: CanvasRenderingContext2D, title: string, font: string) {
  ctx.fillStyle = TEXT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const available = WIDTH - 2 * MARGIN;
  ctx.font = `600 56px ${font}`;
  // Long names get smaller letters instead of being cut off.
  const size = Math.min(56, (56 * available) / ctx.measureText(title).width);
  ctx.font = `600 ${size}px ${font}`;
  ctx.fillText(title, WIDTH / 2, 110);
}

function drawBrand(ctx: CanvasRenderingContext2D, logo: ImageBitmap, font: string) {
  const size = 60;
  const gap = 18;
  ctx.font = `500 32px ${font}`;
  const left = (WIDTH - size - gap - ctx.measureText(APP_NAME).width) / 2;
  const top = 1240;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(left, top, size, size, 14);
  ctx.clip();
  ctx.drawImage(logo, left, top, size, size);
  ctx.restore();

  ctx.fillStyle = TEXT;
  ctx.textAlign = "left";
  ctx.fillText(APP_NAME, left + size + gap, top + size / 2);
}

function drawClothes(ctx: CanvasRenderingContext2D, pieces: PicturePiece[]) {
  const inOrder = (order: Category[]) => order.flatMap((c) => pieces.filter((piece) => piece.category === c));
  const body = inOrder(BODY);
  const beside = inOrder(BESIDE);

  if (body.length === 0 || beside.length === 0) {
    drawColumn(ctx, [...body, ...beside], MARGIN, WIDTH - 2 * MARGIN);
    return;
  }
  const bodyWidth = 580;
  const besideLeft = MARGIN + bodyWidth + GAP;
  drawColumn(ctx, body, MARGIN, bodyWidth);
  drawColumn(ctx, beside, besideLeft, WIDTH - MARGIN - besideLeft);
}

/** Stacks pieces in a column, vertically centred in the space between the title and the brand. */
function drawColumn(ctx: CanvasRenderingContext2D, pieces: PicturePiece[], left: number, width: number) {
  const available = CLOTHES_BOTTOM - CLOTHES_TOP - GAP * (pieces.length - 1);
  const total = pieces.reduce((sum, { category }) => sum + RELATIVE_HEIGHT[category], 0);
  const topHeight = Math.min(MAX_TOP_HEIGHT, available / total);

  // Wide pieces are limited by the column width and end up lower than planned. Using their
  // real size keeps the column free of holes.
  const sizes = pieces.map(({ category, image }) => {
    const scale = Math.min((RELATIVE_HEIGHT[category] * topHeight) / image.height, width / image.width);
    return { width: image.width * scale, height: image.height * scale };
  });
  const height = sizes.reduce((sum, size) => sum + size.height, 0) + GAP * (pieces.length - 1);

  let y = CLOTHES_TOP + (CLOTHES_BOTTOM - CLOTHES_TOP - height) / 2;
  pieces.forEach(({ image }, i) => {
    ctx.drawImage(image, left + (width - sizes[i].width) / 2, y, sizes[i].width, sizes[i].height);
    y += sizes[i].height + GAP;
  });
}
