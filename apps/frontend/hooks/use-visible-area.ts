"use client";

import { useEffect, useState } from "react";

/**
 * The part of the screen the user can actually see, keyboard excluded. A phone's keyboard does
 * not shrink the page: a box taller than the space above it ends up under the keyboard, and on
 * iOS dragging it then pans the page behind instead of scrolling the box. Sizing the box to this
 * area keeps it whole on screen, so only its own list scrolls.
 *
 * Returns CSS variables (--visible-top, --visible-height) to set on the box, or nothing when
 * the browser has no visualViewport.
 */
export function useVisibleArea(active: boolean) {
  const [area, setArea] = useState<{ top: number; height: number } | null>(null);

  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!active || !vv) return;
    const update = () => setArea({ top: vv.offsetTop, height: vv.height });
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, [active]);

  if (!active || !area) return undefined;
  return {
    "--visible-top": `${area.top}px`,
    "--visible-height": `${area.height}px`,
  } as React.CSSProperties;
}
