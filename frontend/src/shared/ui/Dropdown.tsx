"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import styles from "./dropdown.module.css";

interface DropdownProps {
  open: boolean;
  /** `returnFocus` is true when the user pressed Esc: put focus back on the field. */
  onClose: (returnFocus: boolean) => void;
  /**
   * The boxes the panel opens under (usually the field's box; two for a pair of date
   * fields). Clicks inside them don't count as "outside".
   */
  anchors: RefObject<HTMLElement | null>[];
  /** Accessible name of the panel. */
  label: string;
  id?: string;
  /** Panel width; defaults to the width of the anchors. Never wider than the screen. */
  width?: number;
  /** Minimum width when it follows the anchors. */
  minWidth?: number;
  maxHeight?: number;
  children: ReactNode;
}

const GAP = 6;
const EDGE = 12;

/**
 * A panel that drops down from a field, like a native select: under the field (or above it
 * when there is no room below), aligned to its left edge (or right edge near the screen
 * edge). Click outside, Tab away or Esc closes it.
 * Focus moves to the element marked `data-autofocus` when it opens.
 *
 * It is position: fixed and stays in place in the DOM (no portal), so it also works inside a
 * modal <dialog> and is never clipped by a scrolling parent.
 */
export function Dropdown({
  open,
  onClose,
  anchors,
  label,
  id,
  width,
  minWidth = 0,
  maxHeight = 440,
  children,
}: DropdownProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  // latest props for the listeners, without re-subscribing on every render
  const latest = useRef({ anchors, onClose, width, minWidth, maxHeight });
  useLayoutEffect(() => {
    latest.current = { anchors, onClose, width, minWidth, maxHeight };
  });

  const inside = (node: Node | null) =>
    !!node &&
    (!!panelRef.current?.contains(node) ||
      latest.current.anchors.some((a) => a.current?.contains(node)));

  // place the panel, and keep it attached to the field while the page scrolls or resizes
  useLayoutEffect(() => {
    if (!open) return;
    const place = (first = false) => {
      const panel = panelRef.current;
      const rects = latest.current.anchors
        .map((a) => a.current?.getBoundingClientRect())
        .filter((r): r is DOMRect => !!r);
      if (!panel || rects.length === 0) return;
      const { width: w0, minWidth: minW, maxHeight: maxH } = latest.current;
      const left0 = Math.min(...rects.map((r) => r.left));
      const right0 = Math.max(...rects.map((r) => r.right));
      const top0 = Math.min(...rects.map((r) => r.top));
      const bottom0 = Math.max(...rects.map((r) => r.bottom));
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;

      const w = Math.min(Math.max(w0 ?? right0 - left0, minW), vw - EDGE * 2);
      let left = left0;
      if (left + w > vw - EDGE) left = Math.max(EDGE, right0 - w);
      if (left + w > vw - EDGE) left = vw - EDGE - w;
      // width first: the height depends on it
      panel.style.left = `${left}px`;
      panel.style.width = `${w}px`;

      const below = vh - bottom0 - GAP - EDGE;
      const wanted = Math.min(maxH, panel.scrollHeight);
      // When opening without room below, scroll the page up a little so the whole panel
      // fits under the field (the field stays on screen), rather than covering it.
      if (first && below < wanted && top0 > 72) {
        const before = window.scrollY;
        window.scrollBy({ top: Math.min(wanted - below, top0 - 72), behavior: "instant" });
        if (window.scrollY !== before) return place();
      }
      const above = top0 - GAP - EDGE;
      const up = below < wanted && above > below;

      panel.style.maxHeight = `${Math.max(160, Math.min(maxH, up ? above : below))}px`;
      panel.style.top = up ? "" : `${bottom0 + GAP}px`;
      panel.style.bottom = up ? `${vh - top0 + GAP}px` : "";
      panel.dataset.side = up ? "top" : "bottom";
      panel.style.visibility = "visible";
    };
    place(true);
    const follow = () => place();
    window.addEventListener("resize", follow);
    window.addEventListener("scroll", follow, true);
    return () => {
      window.removeEventListener("resize", follow);
      window.removeEventListener("scroll", follow, true);
    };
  }, [open]);

  // move focus into the panel (e.g. the search box), without scrolling the page
  useEffect(() => {
    if (!open) return;
    panelRef.current
      ?.querySelector<HTMLElement>("[data-autofocus]")
      ?.focus({ preventScroll: true });
  }, [open]);

  // a click anywhere else closes it
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!inside(e.target as Node)) latest.current.onClose(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  if (!open) return null;

  return (
    <div
      ref={panelRef}
      id={id}
      role="dialog"
      aria-label={label}
      className={styles.panel}
      style={{ visibility: "hidden" }}
      onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key !== "Escape") return;
        // close only the dropdown, not a dialog around it
        e.preventDefault();
        e.stopPropagation();
        onClose(true);
      }}
      onBlur={(e: FocusEvent<HTMLDivElement>) => {
        // Tab out of the panel closes it (clicks on empty space have no relatedTarget)
        if (e.relatedTarget && !inside(e.relatedTarget as Node)) onClose(false);
      }}
    >
      {children}
    </div>
  );
}
