"use client";

import { useEffect, useState } from "react";
import styles from "./legal.module.css";

/** The section links; the one being read is marked as you scroll. */
export function Contents({ sections }: { sections: { id: string; title: string }[] }) {
  const [current, setCurrent] = useState(sections[0]?.id);

  useEffect(() => {
    const els = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => el !== null);
    const onScroll = () => {
      // the last section whose heading has passed the top third of the screen
      const line = window.innerHeight / 3;
      let id = els[0]?.id;
      for (const el of els) if (el.getBoundingClientRect().top <= line) id = el.id;
      setCurrent(id);
    };
    onScroll();
    // opened on a section link (/privacy#keep): the browser scrolls there after this runs
    const late = window.setTimeout(onScroll, 300);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("hashchange", onScroll);
    return () => {
      window.clearTimeout(late);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("hashchange", onScroll);
    };
  }, [sections]);

  return (
    <>
      {sections.map((s) => (
        <a
          key={s.id}
          href={`#${s.id}`}
          className={styles.tocLink}
          aria-current={s.id === current ? "true" : undefined}
        >
          {s.title}
        </a>
      ))}
    </>
  );
}
