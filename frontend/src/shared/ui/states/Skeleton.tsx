import type { CSSProperties } from "react";
import styles from "./motion.module.css";

/**
 * A grey shimmering block standing in for content (wayfar-states `.wf-shim`). Size and corner
 * radius match the real element: 6 for text lines, 10 for fields, 999 for pills, 12 for rows.
 * Decorative: wrap a page's blocks in <SkeletonGroup> so screen readers hear "loading" once.
 */
export function Skeleton({
  w = "100%",
  h = 12,
  r = 6,
  style,
}: {
  w?: CSSProperties["width"];
  h?: CSSProperties["height"];
  r?: CSSProperties["borderRadius"];
  style?: CSSProperties;
}) {
  return (
    <span
      className={styles.shim}
      style={{ display: "block", width: w, height: h, borderRadius: r, flexShrink: 0, ...style }}
    />
  );
}
