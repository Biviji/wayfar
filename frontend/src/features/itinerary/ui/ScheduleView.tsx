"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { todayIso, type IsoDate } from "@/shared/lib/dates";
import { ArrowLeftIcon, ArrowRightIcon, PlusIcon } from "@/shared/ui/icons";
import { AlertIcon, Skeleton, SkeletonGroup, StatusScreen } from "@/shared/ui/states";
import { useBookings } from "../api/bookings";
import { usePlanItems } from "../api/itinerary";
import {
  clock,
  eventsForDay,
  hourRange,
  placeEvents,
  weekCount,
  weekDays,
  weekOf,
  type ScheduleEvent,
} from "../model/schedule";
import styles from "./schedule.module.css";

const HOUR = 40; // px per hour
/** The hour lines between `from` and `to` (not the edges). */
const hoursBetween = (from: number, to: number) =>
  Array.from({ length: (to - from) / 60 - 1 }, (_, i) => from + 60 + i * 60);

const weekday = (d: IsoDate) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
const dayNumber = (d: IsoDate) => Number(d.slice(8, 10));

/**
 * The Schedule tab (wayfar trip-pages TripDetails / TripWeek2-3): the trip's days a week at a
 * time, activities and bookings as blocks by time. `?week=` keeps the page in the address.
 */
export function ScheduleView({
  tripId,
  start,
  end,
  readOnly = false,
}: {
  tripId: string;
  start: IsoDate;
  end: IsoDate;
  /** A companion who can only view: no "Add plan", and the plans don't open for editing. */
  readOnly?: boolean;
}) {
  const items = usePlanItems(tripId);
  const bookings = useBookings(tripId);
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const today = todayIso();

  const pages = weekCount(start, end);
  const asked = Number(params.get("week"));
  // no ?week: the week with today in it during the trip, else the first
  const fallback = today >= start && today <= end ? weekOf(start, today) : 1;
  const week = Number.isInteger(asked) && asked >= 1 && asked <= pages ? asked : fallback;
  const days = weekDays(start, week);
  const go = (n: number) => {
    const q = new URLSearchParams(params);
    q.set("week", String(n));
    router.replace(`${pathname}?${q}`, { scroll: false });
  };
  // the plan's first day on this page, for "Add plan"
  const planHref = `/trips/${tripId}/plan?day=${days[0] <= end ? days[0] : start}`;

  if (items.isPending || bookings.isPending) {
    return (
      <SkeletonGroup
        label="Loading the schedule…"
        style={{ display: "flex", flexDirection: "column", gap: 16 }}
      >
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <Skeleton w={120} h={40} r={999} />
        </div>
        <Skeleton h={520} r={14} />
      </SkeletonGroup>
    );
  }
  if (items.isError || bookings.isError) {
    return (
      <StatusScreen
        framed
        headingLevel={2}
        tone="danger"
        icon={<AlertIcon />}
        title="We couldn't load the schedule"
        actions={[
          {
            label: "Try again",
            primary: true,
            onClick: () => {
              void items.refetch();
              void bookings.refetch();
            },
          },
        ]}
      >
        {(items.error ?? bookings.error)?.message}
      </StatusScreen>
    );
  }

  const byDay = days.map((d) => (d > end ? [] : eventsForDay(items.data, bookings.data, d)));
  const anyUntimed = byDay.some((ev) => ev.some((e) => e.start === null));
  // this week's hours: 07–22, wider when something is earlier or later
  const { from, to } = hourRange(byDay.flat());
  const px = (m: number) => ((m - from) / 60) * HOUR;
  const HOURS = hoursBetween(from, to);
  const itemHref = (e: ScheduleEvent, d: IsoDate) =>
    `/trips/${tripId}/plan?day=${d}${e.itemId ? `#item-${e.itemId}` : ""}`;

  return (
    <div className={styles.wrap}>
      <div className={styles.bar}>
        <p className={styles.range}>
          Week {week} of {pages}
        </p>
        {readOnly ? null : (
          <Link href={planHref} className={styles.add}>
            <PlusIcon size={16} /> Add plan
          </Link>
        )}
      </div>

      <section className={styles.card} aria-label={`Week ${week} of the trip`}>
        {/* desktop: a week grid by the hour */}
        <div className={styles.grid} role="presentation">
          <div className={styles.corner} />
          {days.map((d) => (
            <div key={d} className={styles.dayHead} data-off={d > end || undefined}>
              <span className={styles.weekday}>{weekday(d)}</span>
              <span className={styles.date} data-today={d === today || undefined}>
                {dayNumber(d)}
              </span>
            </div>
          ))}

          {anyUntimed ? (
            <>
              <div className={styles.anyLabel}>Any time</div>
              {days.map((d, i) => (
                <div key={d} className={styles.anyCell} data-off={d > end || undefined}>
                  {byDay[i]
                    .filter((e) => e.start === null)
                    .map((e) => (
                      <EventLink
                        readOnly={readOnly}
                        key={e.key}
                        href={itemHref(e, d)}
                        className={`${styles.chip} ${styles.kind}`}
                        data-kind={e.kind}
                      >
                        {e.title}
                      </EventLink>
                    ))}
                </div>
              ))}
            </>
          ) : null}

          <div className={styles.hours} style={{ height: px(to) }}>
            {HOURS.map((h) => (
              <span key={h} style={{ top: px(h) }}>
                {clock(h)}
              </span>
            ))}
          </div>
          {days.map((d, i) => (
            <div
              key={d}
              className={styles.column}
              data-off={d > end || undefined}
              style={{ height: px(to) }}
            >
              {HOURS.map((h) => (
                <span key={h} className={styles.line} style={{ top: px(h) }} />
              ))}
              {placeEvents(byDay[i]).map((e) => {
                // before the first hour: at the top edge (its time label says when)
                // fills its hours, with a thin gap so back-to-back activities stay apart
                const top = Math.max(0, Math.min(px(e.start), px(to) - 36)) + 2;
                const height = Math.max(px(Math.min(e.end, to)) - top - 1, 36);
                return (
                  <EventLink
                    readOnly={readOnly}
                    key={e.key}
                    href={itemHref(e, d)}
                    className={`${styles.event} ${styles.kind}`}
                    data-kind={e.kind}
                    style={{
                      top,
                      height,
                      left: `calc(${(e.lane / e.lanes) * 100}% + 2px)`,
                      width: `calc(${100 / e.lanes}% - 4px)`,
                    }}
                  >
                    <span className={styles.time}>{clock(e.start)}</span>
                    <span className={styles.title}>{e.title}</span>
                  </EventLink>
                );
              })}
            </div>
          ))}
        </div>

        {/* phones: each day's events as a list */}
        <ol className={styles.list}>
          {days
            .map((d, i) => ({ d, events: byDay[i] }))
            .filter(({ d, events }) => d <= end && events.length > 0)
            .map(({ d, events }) => (
              <li key={d} className={styles.listDay}>
                <p className={styles.listHead}>
                  {weekday(d)} {dayNumber(d)}
                  {d === today ? <span className={styles.todayChip}>Today</span> : null}
                </p>
                {events.map((e) => (
                  <EventLink
                    readOnly={readOnly}
                    key={e.key}
                    href={itemHref(e, d)}
                    className={`${styles.listEvent} ${styles.kind}`}
                    data-kind={e.kind}
                  >
                    <span className={styles.time}>
                      {e.start === null ? "Any time" : clock(e.start)}
                    </span>
                    <span className={styles.title}>{e.title}</span>
                  </EventLink>
                ))}
              </li>
            ))}
        </ol>

        <nav className={styles.pager} aria-label="Weeks">
          <button
            type="button"
            className={styles.pageNav}
            disabled={week <= 1}
            aria-label="Previous week"
            onClick={() => go(week - 1)}
          >
            <ArrowLeftIcon size={14} /> Previous<span className={styles.wide}>week</span>
          </button>
          <span className={styles.pages}>
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                className={styles.page}
                aria-current={n === week ? "page" : undefined}
                aria-label={`Week ${n}`}
                onClick={() => go(n)}
              >
                {n}
              </button>
            ))}
          </span>
          <button
            type="button"
            className={styles.pageNav}
            disabled={week >= pages}
            aria-label="Next week"
            onClick={() => go(week + 1)}
          >
            Next<span className={styles.wide}>week</span> <ArrowRightIcon size={14} />
          </button>
        </nav>
      </section>
    </div>
  );
}

/** A plan in the week: opens it in the day plan, or (read-only) just shows it. */
function EventLink({
  readOnly,
  href,
  ...props
}: {
  readOnly: boolean;
  href: string;
  className?: string;
  style?: CSSProperties;
  "data-kind"?: string;
  children: ReactNode;
}) {
  return readOnly ? <span {...props} /> : <Link href={href} {...props} />;
}
