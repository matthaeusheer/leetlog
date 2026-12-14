/**
 * Canvas helpers shared by the landing hero's lamp and the Spotlight: offscreen canvases, and the
 * lamp's paper grain (a tile of fine random alpha, eaten out of whatever a canvas has drawn).
 * Browser only.
 */

/** A canvas of at least 1×1 device pixels. */
export function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = Math.max(1, Math.round(width));
  element.height = Math.max(1, Math.round(height));
  return element;
}

/** Fine static noise: random alpha per device pixel, like paper grain. */
export function grainTile() {
  const tile = canvas(128, 128);
  const tileContext = tile.getContext("2d");
  if (!tileContext) return tile;
  const image = tileContext.createImageData(128, 128);
  for (let i = 0; i < image.data.length; i += 4) image.data[i + 3] = Math.random() * 255;
  tileContext.putImageData(image, 0, 0);
  return tile;
}

/** Eat a little random alpha out of whatever a context has drawn. */
export function applyGrain(
  context: CanvasRenderingContext2D,
  pattern: CanvasPattern | null,
  amount: number,
  dpr: number,
) {
  if (!pattern) return;
  context.globalCompositeOperation = "destination-out";
  // One grain dot per device pixel: coarser on 1x screens, so lighter there.
  context.globalAlpha = amount * (dpr >= 2 ? 1 : 0.6);
  context.fillStyle = pattern;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
  context.globalCompositeOperation = "source-over";
  context.globalAlpha = 1;
}
