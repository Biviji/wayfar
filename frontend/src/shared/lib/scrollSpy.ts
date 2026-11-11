"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Scroll-spy for an in-page menu: which of the sections (by element id) you are reading, and
 * a `go(id)` that glides there. While a glide runs, the active item jumps straight to the
 * target instead of flickering through the sections in between.
 *
 * `offset` is how far below the top of the window a section counts as "reached".
 */
export function useScrollSpy(ids: readonly string[], offset = 120) {
  const [active, setActive] = useState<string>(ids[0] ?? "");
  const gliding = useRef<string | null>(null);
  const key = ids.join("|");

  useEffect(() => {
    const list = key.split("|");
    let frame = 0;
    let release = 0;

    const measure = () => {
      frame = 0;
      if (gliding.current) return;
      const els = list
        .map((id) => document.getElementById(id))
        .filter((el): el is HTMLElement => !!el && el.offsetParent !== null);
      if (els.length === 0) return; // page hidden (kept mounted in the background)
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let current = els[0].id;
      if (atBottom) current = els[els.length - 1].id;
      else for (const el of els) if (el.getBoundingClientRect().top <= offset) current = el.id;
      setActive(current);
    };
    const onScroll = () => {
      if (gliding.current) {
        // the glide is over when scrolling has been quiet for a moment
        clearTimeout(release);
        // keep the clicked item: near the page bottom its section may not reach the top
        release = window.setTimeout(() => (gliding.current = null), 140);
        return;
      }
      frame ||= requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
      clearTimeout(release);
    };
  }, [key, offset]);

  const go = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    setActive(id);
    gliding.current = id;
    el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
    history.replaceState(history.state, "", `#${id}`);
    // no scroll needed (already there): let the spy take over again
    window.setTimeout(() => {
      if (gliding.current === id) gliding.current = null;
    }, 1500);
  }, []);

  return { active, go };
}
