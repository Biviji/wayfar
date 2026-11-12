"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { todayIso } from "@/shared/lib/dates";
import { ChevronRightIcon } from "@/shared/ui/icons";
import { Bone, SkeletonGroup } from "@/shared/ui/states";
import { useBookings } from "../api/bookings";
import { usePlanItems } from "../api/itinerary";
import { eventsOn } from "../model/bookings";
import { dayChip, hhmm, tripDays } from "../model/plan";
import { BookingIcon } from "./BookingIcon";
import { CategoryIcon } from "./CategoryIcon";
import styles from "./itinerary.module.css";

type Entry = {
  key: string;
  day: string;
  time: string;
  title: string;
  detail: string;
  icon: ReactNode;
};

/**
 * Board Travel "Next up": the next few things on the trip from today on, bookings and
 * planned activities together, in time order.
 */
export function NextUp({
  tripId,
  start,
  end,
  limit = 3,
  hint,
}: {
  tripId: string;
  start: string;
  end: string;
  limit?: number;
  /** Quiet note at the right of the title, e.g. "in 3 days". */
  hint?: string;
}) {
  const bookings = useBookings(tripId);
  const items = usePlanItems(tripId);
  const t = `/trips/${encodeURIComponent(tripId)}`;

  if (bookings.isPending || items.isPending) {
    return (
      <section className={styles.card}>
        <SkeletonGroup label="Loading what's next…">
          <Bone width={80} height={14} />
          <Bone width="100%" height={40} />
        </SkeletonGroup>
      </section>
    );
  }

  const today = todayIso();
  const entries: Entry[] = [];
  for (const day of tripDays(start, end).filter((d) => d >= today)) {
    for (const e of eventsOn(bookings.data ?? [], day))
      entries.push({ ...e, day, icon: <BookingIcon kind={e.kind} size={14} /> });
    for (const i of (items.data ?? []).filter((x) => x.day === day))
      entries.push({
        key: i.id,
        day,
        time: hhmm(i.start_time),
        title: i.title,
        detail: i.place ?? "",
        icon: <CategoryIcon category={i.category} size={14} />,
      });
    if (entries.length >= limit) break;
  }
  const next = entries
    .sort((a, b) => a.day.localeCompare(b.day) || (a.time || "99").localeCompare(b.time || "99"))
    .slice(0, limit);

  return (
    <section className={`${styles.card} ${styles.nextUp}`} aria-labelledby="next-up">
      <div className={styles.nextHead}>
        <h2 id="next-up" className={styles.dayTitle}>
          Next up
        </h2>
        {hint ? <span className={styles.dayOf}>{hint}</span> : null}
      </div>
      {next.length === 0 ? (
        <p className={styles.muted}>
          Nothing planned yet.{" "}
          <Link href={`${t}/organize`} className={styles.inlineLink}>
            Add bookings
          </Link>{" "}
          or{" "}
          <Link href={`${t}/plan`} className={styles.inlineLink}>
            plan your days
          </Link>
          .
        </p>
      ) : (
        <ul className={styles.nextList}>
          {next.map((e) => {
            const c = dayChip(e.day);
            return (
              <li key={e.key}>
                <Link href={`${t}/plan?day=${e.day}`} className={styles.nextRow}>
                  {e.icon}
                  <span className={styles.itemText}>
                    <span className={styles.itemTitle}>{e.title}</span>
                    <span className={styles.itemMeta}>
                      {[`${c.weekday}, ${c.date}`, e.time, e.detail].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <ChevronRightIcon size={14} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
