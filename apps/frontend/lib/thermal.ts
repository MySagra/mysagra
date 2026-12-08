/**
 * Black and white for thermal receipt printers: they only print black dots, so a logo has to
 * become 1-bit before it reaches them. Done here, at the printer's own resolution, the result is
 * exactly what comes out of the printer (no rescaling to blur a dither pattern).
 */

export type MonoMode = "threshold" | "atkinson" | "floyd" | "bayer";

export const MONO_MODES: MonoMode[] = [
  "threshold",
  "atkinson",
  "floyd",
  "bayer",
];

/** MyStampa prints on 80 mm rolls at 203 dpi: 576 dots across. */
export const PRINT_WIDTH = 576;

export interface MonoOptions {
  /** -100 (darker) … 100 (lighter) */
  brightness?: number;
  /** -100 (flatter) … 100 (punchier) */
  contrast?: number;
  /** Swap ink and paper: white logo on a black block */
  invert?: boolean;
}

interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

// Ordered dither: 4×4 Bayer matrix, scaled to 0–255 thresholds
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (v) => ((v + 0.5) / 16) * 255,
);

/** Lightness of every pixel, transparent parts counted as paper (white), with brightness/contrast applied. */
export function grayscale(
  { data, width, height }: Pixels,
  { brightness = 0, contrast = 0, invert = false }: MonoOptions = {},
) {
  const gray = new Float32Array(width * height);
  const c = contrast * 2.55;
  const k = (259 * (c + 255)) / (255 * (259 - c));
  const b = brightness * 1.28;
  for (let i = 0, p = 0; p < gray.length; i += 4, p++) {
    const a = data[i + 3] / 255;
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    let v = lum * a + 255 * (1 - a);
    v = k * (v - 128) + 128 + b;
    if (invert) v = 255 - v;
    gray[p] = v < 0 ? 0 : v > 255 ? 255 : v;
  }
  return gray;
}

/** Converts the pixels in place to pure black and white, fully opaque. */
export function toMono(px: Pixels, mode: MonoMode, opts: MonoOptions = {}) {
  const { width: w, height: h, data } = px;
  const g = grayscale(px, opts);

  if (mode === "threshold") {
    for (let p = 0; p < g.length; p++) g[p] = g[p] < 128 ? 0 : 255;
  } else if (mode === "bayer") {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        g[y * w + x] = g[y * w + x] < BAYER[(y & 3) * 4 + (x & 3)] ? 0 : 255;
  } else if (mode === "floyd") {
    // Error diffusion, serpentine so the error does not drift in one direction
    for (let y = 0; y < h; y++) {
      const ltr = y % 2 === 0;
      for (let i = 0; i < w; i++) {
        const x = ltr ? i : w - 1 - i;
        const p = y * w + x;
        const old = g[p];
        const nv = old < 128 ? 0 : 255;
        const err = old - nv;
        g[p] = nv;
        const dx = ltr ? 1 : -1;
        if (x + dx >= 0 && x + dx < w) g[p + dx] += (err * 7) / 16;
        if (y + 1 < h) {
          if (x - dx >= 0 && x - dx < w) g[p + w - dx] += (err * 3) / 16;
          g[p + w] += (err * 5) / 16;
          if (x + dx >= 0 && x + dx < w) g[p + w + dx] += err / 16;
        }
      }
    }
  } else {
    // Atkinson: spreads only 6/8 of the error, so flat areas stay clean and contrast stays high
    const spread: [number, number][] = [
      [1, 0],
      [2, 0],
      [-1, 1],
      [0, 1],
      [1, 1],
      [0, 2],
    ];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const old = g[p];
        const nv = old < 128 ? 0 : 255;
        const err = (old - nv) / 8;
        g[p] = nv;
        for (const [dx, dy] of spread) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < w && ny < h) g[ny * w + nx] += err;
        }
      }
    }
  }

  for (let i = 0, p = 0; p < g.length; i += 4, p++) {
    const v = g[p] < 128 ? 0 : 255;
    data[i] = data[i + 1] = data[i + 2] = v;
    data[i + 3] = 255;
  }
  return px;
}
