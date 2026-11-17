"use client";

import { useId } from "react";
import { flushSync } from "react-dom";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** True while a smooth swap is running (sliding highlights jump; the transition glides them). */
export const inViewTransition = () =>
  typeof document !== "undefined" && "vt" in document.documentElement.dataset;

/**
 * Runs a state change as a smooth swap: the old content fades out while the new one fades in,
 * panels marked with `usePanelTransition` ease to their new height, and sliding highlights
 * glide. Never blank, never a jump. Without View Transitions (or with reduced motion) the
 * change simply happens.
 */
export function smoothly(update: () => void) {
  if (typeof document === "undefined" || !document.startViewTransition || reduced()) {
    update();
    return;
  }
  const root = document.documentElement;
  root.dataset.vt = "";
  const t = document.startViewTransition(() => flushSync(update));
  void t.finished.finally(() => delete root.dataset.vt);
}

/**
 * Marks an element (a tab panel, a sliding highlight) to move on its own in `smoothly`
 * swaps: it gets a unique view-transition name. Spread the result into the element's props.
 */
export function useViewTransitionName(kind: "panel" | "indicator") {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, "");
  return {
    className: kind === "panel" ? "vt-panel" : "vt-indicator",
    style: { viewTransitionName: `vt-${kind}-${id}` },
  };
}
