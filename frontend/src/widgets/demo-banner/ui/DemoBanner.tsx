import Link from "next/link";
import { IS_DEMO } from "@/shared/config/demo";
import styles from "./demoBanner.module.css";

/** A thin strip on every page of the live demo: what it is, and not to add real documents. */
export function DemoBanner() {
  if (!IS_DEMO) return null;
  return (
    <aside className={styles.banner} aria-label="About this demo">
      <span>
        <b>Portfolio demo.</b> Please don&apos;t add real passports or documents. Sign up, or{" "}
        <Link href="/login?demo=1">try the demo account</Link>. The first page can take a minute
        while the free server wakes up.
      </span>
    </aside>
  );
}
