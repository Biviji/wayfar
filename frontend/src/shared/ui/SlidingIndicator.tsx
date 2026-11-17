"use client";

import { useLayoutEffect, useRef } from "react";
import { inViewTransition, useViewTransitionName } from "@/shared/lib/viewTransition";
import styles from "./slidingIndicator.module.css";

const ACTIVE =
  ':scope > [aria-current="page"], :scope > [aria-current="location"], ' +
  ':scope > [aria-selected="true"], :scope > [data-active="true"]';

/**
 * A highlight that glides to the active item of its parent (a nav or tablist that is
 * `position: relative`). The active item is the direct child with aria-current="page",
 * aria-selected="true" or data-active="true".
 *
 * While it is mounted the parent gets `data-indicator`, so its CSS can drop the static
 * highlight it shows before JavaScript runs.
 */
export function SlidingIndicator({
  variant = "pill",
}: {
  /** pill: soft tint behind the item; solid: the accent itself (chips); underline: a line. */
  variant?: "pill" | "solid" | "underline";
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const vt = useViewTransitionName("indicator");

  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    let placed = false;

    const place = () => {
      const active = box.querySelector<HTMLElement>(ACTIVE);
      if (!active || active.offsetWidth === 0) {
        el.style.opacity = "0";
        return;
      }
      const top =
        variant !== "underline"
          ? active.offsetTop
          : // on the bottom edge of the row, never past it (that would add a scrollbar)
            Math.min(active.offsetTop + active.offsetHeight, box.clientHeight) - 2;
      const apply = () => {
        el.style.width = `${active.offsetWidth}px`;
        if (variant !== "underline") el.style.height = `${active.offsetHeight}px`;
        el.style.transform = `translate3d(${active.offsetLeft}px, ${top}px, 0)`;
        el.style.opacity = "1";
      };
      // in a smooth swap jump to the end state: an underline is lifted out and glided by the
      // transition; a pill (under its label) moves with the new view instead of lagging behind
      if (placed && !inViewTransition()) return apply();
      // first placement: jump there, no glide from the corner
      el.style.transition = "none";
      apply();
      void el.offsetWidth;
      el.style.transition = "";
      placed = true;
    };

    place();
    box.dataset.indicator = "";
    const mutations = new MutationObserver(place);
    mutations.observe(box, {
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-current", "aria-selected", "data-active"],
    });
    const sizes = new ResizeObserver(place);
    sizes.observe(box);
    return () => {
      mutations.disconnect();
      sizes.disconnect();
      delete box.dataset.indicator;
    };
  }, [variant]);

  return (
    <span
      ref={ref}
      aria-hidden="true"
      // only underlines are lifted: they never sit under text, a lifted pill would hide its label
      className={variant === "underline" ? `${styles[variant]} ${vt.className}` : styles[variant]}
      style={variant === "underline" ? vt.style : undefined}
    />
  );
}
