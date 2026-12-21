"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MinusIcon, PlusIcon, PrinterIcon, RotateCcwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useI18n } from "@/lib/i18n/client";
import { MONO_MODES, PRINT_WIDTH, toMono, type MonoMode } from "@/lib/thermal";
import { cn } from "@/lib/utils";

export interface CropRatio {
  label: string;
  /** width / height; null keeps the picture's own proportions */
  value: number | null;
}

const MAX_ZOOM = 4;
const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, n));

/**
 * Mini editor shown right after a picture is picked: drag (or arrow keys) to move it,
 * wheel, pinch or the slider to zoom, then the framed part is cut on a canvas and handed back as a file.
 */
export function ImageCropDialog({
  file,
  ratios,
  maxWidth = 1600,
  keepTransparency = false,
  thermal = false,
  deferred = false,
  onCancel,
  onConfirm,
}: {
  file: File | null;
  ratios: CropRatio[];
  /** Longest output side, so uploads stay light whatever the camera took */
  maxWidth?: number;
  /** PNG out instead of WebP/JPEG (logos with a transparent background) */
  keepTransparency?: boolean;
  /** Receipt logo: converted to 1-bit black and white at the printer's width, with a live preview */
  thermal?: boolean;
  /** The crop is kept and goes up later with the form's Save, so the button only says "Crop" */
  deferred?: boolean;
  onCancel: () => void;
  onConfirm: (cropped: File) => void;
}) {
  const { t } = useI18n();
  const c = t.crop;
  return (
    <Dialog open={!!file} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="flex max-h-[92svh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogHeader className="border-b border-border px-5 py-4 pr-12">
          <DialogTitle>{c.title}</DialogTitle>
          <DialogDescription>{c.hint}</DialogDescription>
        </DialogHeader>
        {file && (
          <Editor
            key={`${file.name}-${file.size}-${file.lastModified}`}
            file={file}
            ratios={ratios}
            maxWidth={maxWidth}
            keepTransparency={keepTransparency}
            thermal={thermal}
            deferred={deferred}
            onCancel={onCancel}
            onConfirm={onConfirm}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Editor({
  file,
  ratios,
  maxWidth,
  keepTransparency,
  thermal,
  deferred,
  onCancel,
  onConfirm,
}: {
  file: File;
  ratios: CropRatio[];
  maxWidth: number;
  keepTransparency: boolean;
  thermal: boolean;
  deferred: boolean;
  onCancel: () => void;
  onConfirm: (cropped: File) => void;
}) {
  const { t } = useI18n();
  const c = t.crop;
  const stageRef = useRef<HTMLDivElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [ratioIdx, setRatioIdx] = useState(0);
  const [zoomState, setZoom] = useState<number | null>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  // Thermal printing
  const [mono, setMono] = useState<MonoMode>("threshold");
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [invert, setInvert] = useState(false);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);

  // Decode the picked file once
  useEffect(() => {
    const u = URL.createObjectURL(file);
    const el = new Image();
    let live = true;
    el.onload = () => {
      if (!live) return;
      setImg(el);
      setUrl(u);
      setFailed(false);
    };
    // A load cut short by the cleanup below (revoked URL) is not a broken picture
    el.onerror = () => live && setFailed(true);
    el.src = u;
    return () => {
      live = false;
      URL.revokeObjectURL(u);
    };
  }, [file]);

  // The stage follows the dialog's width
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) =>
      setStage({ w: e.contentRect.width, h: e.contentRect.height }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const iw = img?.naturalWidth ?? 1;
  const ih = img?.naturalHeight ?? 1;
  const aspect = ratios[ratioIdx]?.value ?? iw / ih;
  // The frame: as large as the stage allows, with some room around it to see what is cut away
  const pad = 20;
  const fw = Math.max(
    1,
    Math.min(stage.w - pad * 2, (stage.h - pad * 2) * aspect),
  );
  const fh = fw / aspect;
  const cover = Math.max(fw / iw, fh / ih);
  /** Logos may shrink until the whole picture fits: the space left over becomes white paper (or stays transparent). */
  const canContain = thermal || keepTransparency;
  const minZoom = canContain
    ? Math.min(iw, ih * aspect) / Math.max(iw, ih * aspect)
    : 1;
  // Logos open whole, photos open filling the frame
  const zoom = zoomState ?? minZoom;
  const scale = cover * zoom;
  const dw = iw * scale;
  const dh = ih * scale;

  /** A picture larger than the frame keeps it full; a smaller one stays inside it. */
  const fit = useCallback(
    (p: { x: number; y: number }, s: number) => {
      const mx = Math.abs(iw * s - fw) / 2;
      const my = Math.abs(ih * s - fh) / 2;
      return { x: clamp(p.x, -mx, mx), y: clamp(p.y, -my, my) };
    },
    [iw, ih, fw, fh],
  );

  const zoomTo = (z: number) => {
    const next = clamp(z, minZoom, MAX_ZOOM);
    setZoom(next);
    setPos((p) =>
      fit({ x: (p.x * next) / zoom, y: (p.y * next) / zoom }, cover * next),
    );
  };

  // Wheel zoom needs a non-passive listener to keep the page from scrolling
  const zoomRef = useRef(zoomTo);
  const zoomRefValue = useRef(zoom);
  useEffect(() => {
    zoomRef.current = zoomTo;
    zoomRefValue.current = zoom;
  });
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomRef.current(zoomRefValue.current * Math.exp(-e.deltaY * 0.0015));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom };
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      zoomTo(
        (pinch.current.zoom * Math.hypot(a.x - b.x, a.y - b.y)) /
          pinch.current.dist,
      );
      return;
    }
    setPos((p) =>
      fit({ x: p.x + e.clientX - prev.x, y: p.y + e.clientY - prev.y }, scale),
    );
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 40 : 10;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    if (moves[e.key]) {
      e.preventDefault();
      setPos((p) =>
        fit({ x: p.x + moves[e.key][0], y: p.y + moves[e.key][1] }, scale),
      );
    } else if (e.key === "+" || e.key === "=") zoomTo(zoom + 0.1);
    else if (e.key === "-") zoomTo(zoom - 0.1);
  };

  const pickRatio = (i: number) => {
    setRatioIdx(i);
    setZoom(null);
    setPos({ x: 0, y: 0 });
  };

  /** Output size: the printer's dot width for a receipt logo, otherwise the longest side capped at maxWidth (never upscaled). */
  const outputSize = () => {
    const sw = fw / scale;
    const sh = fh / scale;
    if (thermal) {
      return {
        w: PRINT_WIDTH,
        h: Math.max(1, Math.round(PRINT_WIDTH / aspect)),
      };
    }
    const longest = Math.min(maxWidth, Math.max(sw, sh));
    return {
      w: Math.max(1, Math.round(aspect >= 1 ? longest : longest * aspect)),
      h: Math.max(1, Math.round(aspect >= 1 ? longest / aspect : longest)),
    };
  };

  /** Draws the framed part of the picture on a canvas of the output size, converted to black and white for printers. */
  const render = useCallback(
    (canvas: HTMLCanvasElement, out: { w: number; h: number }) => {
      if (!img) return false;
      canvas.width = out.w;
      canvas.height = out.h;
      const ctx = canvas.getContext("2d", { willReadFrequently: thermal });
      if (!ctx) return false;
      // The picture placed as on the stage, scaled from frame to output pixels; what falls outside is cut
      const r = out.w / fw;
      const x = (fw / 2 + pos.x - (iw * scale) / 2) * r;
      const y = (fh / 2 + pos.y - (ih * scale) / 2) * r;
      ctx.imageSmoothingQuality = "high";
      ctx.clearRect(0, 0, out.w, out.h);
      // Paper is white: a logo smaller than the frame gets white around it
      if (!keepTransparency) {
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, out.w, out.h);
      }
      ctx.drawImage(img, x, y, iw * scale * r, ih * scale * r);
      if (thermal) {
        const px = ctx.getImageData(0, 0, out.w, out.h);
        toMono(px, mono, { brightness, contrast, invert });
        ctx.putImageData(px, 0, 0);
      }
      return true;
    },
    [
      img,
      thermal,
      keepTransparency,
      fw,
      fh,
      scale,
      iw,
      ih,
      pos.x,
      pos.y,
      mono,
      brightness,
      contrast,
      invert,
    ],
  );

  // Live print preview inside the frame, redrawn on every move, zoom or setting
  const out = outputSize();
  useEffect(() => {
    if (thermal && previewRef.current && stage.w > 0)
      render(previewRef.current, out);
  }, [thermal, render, stage.w, out.w, out.h]); // eslint-disable-line react-hooks/exhaustive-deps

  const confirm = async () => {
    if (!img) return;
    setBusy(true);
    const canvas = document.createElement("canvas");
    if (!render(canvas, outputSize())) return setBusy(false);
    const toBlob = (type: string) =>
      new Promise<Blob | null>((res) => canvas.toBlob(res, type, 0.9));
    // Black and white and transparent logos as PNG (lossless, tiny for 1-bit pictures); photos as WebP, else JPEG
    const png = thermal || keepTransparency;
    let blob = png ? await toBlob("image/png") : await toBlob("image/webp");
    if (!png && blob?.type !== "image/webp") blob = await toBlob("image/jpeg");
    setBusy(false);
    if (!blob) return;
    const ext =
      blob.type.split("/")[1] === "jpeg" ? "jpg" : blob.type.split("/")[1];
    const base = file.name.replace(/\.[^.]+$/, "") || "image";
    onConfirm(new File([blob], `${base}.${ext}`, { type: blob.type }));
  };

  return (
    <>
      <div className="grid gap-4 overflow-y-auto px-5 py-4">
        <div
          ref={stageRef}
          tabIndex={0}
          role="application"
          aria-label={c.stage}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
          className={cn(
            "relative cursor-grab touch-none overflow-hidden rounded-md bg-ink outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:cursor-grabbing",
            thermal ? "h-[min(40svh,15rem)]" : "h-[min(58svh,24rem)]",
          )}
        >
          {failed ? (
            <p className="grid h-full place-items-center px-6 text-center text-sm text-white/80">
              {c.unreadable}
            </p>
          ) : (
            url &&
            stage.w > 0 && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt=""
                  draggable={false}
                  className="pointer-events-none absolute top-1/2 left-1/2 max-w-none"
                  style={{
                    width: dw,
                    height: dh,
                    transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))`,
                  }}
                />
                {/* The frame: everything outside it is dimmed, thirds help placing the subject */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[4px] ring-2 ring-yellow"
                  style={{
                    width: fw,
                    height: fh,
                    boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.6)",
                  }}
                >
                  {thermal && (
                    <canvas
                      ref={previewRef}
                      className="absolute inset-0 size-full rounded-[4px] bg-white [image-rendering:pixelated]"
                    />
                  )}
                  {!thermal && (
                    <>
                      <span className="absolute inset-y-0 left-1/3 w-px bg-white/30" />
                      <span className="absolute inset-y-0 left-2/3 w-px bg-white/30" />
                      <span className="absolute inset-x-0 top-1/3 h-px bg-white/30" />
                      <span className="absolute inset-x-0 top-2/3 h-px bg-white/30" />
                    </>
                  )}
                </div>
              </>
            )
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex min-w-48 flex-1 items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => zoomTo(zoom - 0.25)}
              disabled={zoom <= minZoom}
              aria-label={c.zoomOut}
            >
              <MinusIcon />
            </Button>
            <input
              type="range"
              min={minZoom}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              onChange={(e) => zoomTo(Number(e.target.value))}
              aria-label={c.zoom}
              className="h-1.5 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-panel-strong accent-yellow"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => zoomTo(zoom + 0.25)}
              disabled={zoom >= MAX_ZOOM}
              aria-label={c.zoomIn}
            >
              <PlusIcon />
            </Button>
          </div>
          {ratios.length > 1 && (
            <div
              role="radiogroup"
              aria-label={c.ratio}
              className="inline-flex rounded-sm bg-panel p-0.5"
            >
              {ratios.map((r, i) => (
                <button
                  key={r.label}
                  type="button"
                  role="radio"
                  aria-checked={i === ratioIdx}
                  onClick={() => pickRatio(i)}
                  className={cn(
                    "h-8 rounded-[6px] px-3 text-xs font-semibold whitespace-nowrap transition-colors",
                    i === ratioIdx
                      ? "bg-card text-foreground ring-1 ring-border dark:bg-panel-strong"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {thermal && (
          <section
            aria-labelledby="thermal-title"
            className="grid gap-4 rounded-md border border-border p-4"
          >
            <header className="flex items-start gap-2.5">
              <PrinterIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <h3 id="thermal-title" className="text-sm font-semibold">
                  {c.thermal.title}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {c.thermal.hint}
                </p>
              </div>
              <span className="shrink-0 rounded-[5px] bg-panel px-2 py-1 text-2xs font-semibold text-muted-foreground tabular">
                80 mm · {out.w}×{out.h} px
              </span>
            </header>

            <div className="grid gap-1.5">
              <div
                role="radiogroup"
                aria-label={c.thermal.method}
                className="grid grid-cols-2 gap-1 rounded-sm bg-panel p-0.5 sm:grid-cols-4"
              >
                {MONO_MODES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={mono === m}
                    onClick={() => setMono(m)}
                    className={cn(
                      "h-8 truncate rounded-[6px] px-2 text-xs font-semibold transition-colors",
                      mono === m
                        ? "bg-card text-foreground ring-1 ring-border dark:bg-panel-strong"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {c.thermal.modes[m]}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {c.thermal.modeHints[mono]}
              </p>
            </div>

            <div className="grid items-end gap-x-5 gap-y-3 sm:grid-cols-[1fr_1fr_auto]">
              <Slider
                label={c.thermal.brightness}
                value={brightness}
                onChange={setBrightness}
              />
              <Slider
                label={c.thermal.contrast}
                value={contrast}
                onChange={setContrast}
              />
              <label className="flex cursor-pointer items-center justify-between gap-2.5 text-xs font-medium sm:justify-start">
                {c.thermal.invert}
                <Switch checked={invert} onCheckedChange={setInvert} />
              </label>
            </div>
          </section>
        )}
      </div>

      <footer className="flex items-center gap-2 border-t border-border px-5 py-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mr-auto"
          onClick={() => {
            setZoom(null);
            setPos({ x: 0, y: 0 });
            setBrightness(0);
            setContrast(0);
            setInvert(false);
          }}
        >
          <RotateCcwIcon />
          {c.reset}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t.common.cancel}
        </Button>
        <Button type="button" onClick={confirm} disabled={!img || busy}>
          {deferred ? c.confirmDeferred : c.confirm}
        </Button>
      </footer>
    </>
  );
}

function Slider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="grid gap-1.5 text-xs font-medium">
      <span className="flex justify-between">
        {label}
        <span className="text-muted-foreground tabular">
          {value > 0 ? `+${value}` : value}
        </span>
      </span>
      <input
        type="range"
        min={-100}
        max={100}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={() => onChange(0)}
        className="h-1.5 cursor-pointer appearance-none rounded-full bg-panel-strong accent-yellow"
      />
    </label>
  );
}
