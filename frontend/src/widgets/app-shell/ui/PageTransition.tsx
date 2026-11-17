"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import styles from "./transition.module.css";

const NAV_START = "wayfar:nav-start";

/** Tell the page area a navigation began (the old page eases out, a thin bar runs on top). */
export function navStart() {
  window.dispatchEvent(new Event(NAV_START));
}

const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

/** The trip a step of the trip flow belongs to (Create/edit, Organize, Plan, Travel). */
const FLOW = /^\/trips\/([^/]+)(?:\/(?:edit|organize|plan))?$/;
const flowOf = (path: string) => (path === "/trips/new" ? "new" : (FLOW.exec(path)?.[1] ?? null));

/**
 * Moving between the steps of one trip (or from a new trip to its next step): the header and
 * the step indicator stay put and glide, so only the step's own content fades in.
 */
function isStepChange(from: string, to: string) {
  const a = flowOf(from);
  const b = flowOf(to);
  return !!a && !!b && (a === b || a === "new");
}
/** A trip's own tabs (Schedule, Documents, Journal): one page, the tabs swap themselves. */
const TRIP_TAB = /^\/trips\/([^/]+)(?:\/(?:documents|journal))?$/;
function isTabChange(from: string, to: string) {
  const a = TRIP_TAB.exec(from)?.[1];
  return !!a && a !== "new" && a === TRIP_TAB.exec(to)?.[1];
}
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Wraps the content of the shared app frame. Pages are never remounted (their state and
 * cache stay); only the visual hand-over between them is animated.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const box = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const previous = useRef(pathname);

  useEffect(() => {
    let safety = 0;
    const onStart = () => {
      box.current?.setAttribute("data-leaving", "");
      bar.current?.setAttribute("data-state", "running");
      clearTimeout(safety);
      // a navigation that never lands (cancelled, same page): undo after a while
      safety = window.setTimeout(() => {
        box.current?.removeAttribute("data-leaving");
        bar.current?.removeAttribute("data-state");
      }, 6000);
    };
    window.addEventListener(NAV_START, onStart);
    return () => {
      window.removeEventListener(NAV_START, onStart);
      clearTimeout(safety);
    };
  }, []);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const wasLeaving = el.hasAttribute("data-leaving");
    el.removeAttribute("data-leaving");
    const from = previous.current;
    previous.current = pathname;
    if (bar.current?.dataset.state === "running") bar.current.dataset.state = "done";
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduced() || isTabChange(from, pathname)) return;
    if (isStepChange(from, pathname)) {
      const parts = el.querySelectorAll<HTMLElement>("[data-step-content]");
      parts.forEach((part, i) =>
        part.animate(
          [
            { opacity: 0.55, transform: "translate3d(0, 6px, 0)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 380, delay: i * 30, easing: EASE_OUT, fill: "backwards" },
        ),
      );
      return;
    }
    el.animate(
      // from where the old page left off: a soft settle, not a flash from nothing
      [
        { opacity: wasLeaving ? 0.72 : 0.6, transform: "translate3d(0, 6px, 0)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 380, easing: EASE_OUT },
    );
  }, [pathname]);

  return (
    <>
      <div ref={bar} className={styles.bar} aria-hidden="true" />
      <div ref={box} className={styles.page}>
        {children}
      </div>
    </>
  );
}
