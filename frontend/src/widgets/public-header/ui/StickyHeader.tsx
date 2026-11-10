"use client";

import { useEffect, useRef, type ReactNode } from "react";
import styles from "./public-header.module.css";

/** Sticky top bar that turns to frosted glass once the page is scrolled. */
export function StickyHeader({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const header = ref.current;
    if (!header) return;
    const update = () => {
      header.dataset.scrolled = String(window.scrollY > 8);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header ref={ref} className={styles.header}>
      {children}
    </header>
  );
}
