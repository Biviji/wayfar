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
    if (bar.current?.dataset.state === "running") bar.current.dataset.state = "done";
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduced()) return;
    el.animate(
      [
        {
          opacity: wasLeaving ? 0.2 : 0,
          transform: "translate3d(0, 14px, 0)",
          filter: "blur(6px)",
        },
        { opacity: 1, transform: "none", filter: "blur(0)" },
      ],
      { duration: 520, easing: EASE_OUT },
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
