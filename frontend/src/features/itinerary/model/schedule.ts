import { addDays, daysInclusive, type IsoDate } from "@/shared/lib/dates";
import type { Booking } from "../api/bookings";
import type { Category, PlanItem } from "../api/itinerary";
import { eventsOn } from "./bookings";

/** What an event on the week calendar is, for its colours. */
export type EventKind = "flight" | "transport" | "stay" | "food" | "sight" | "shop";

export interface ScheduleEvent {
  key: string;
  title: string;
  kind: EventKind;
  /** Minutes after midnight; null for "any time". */
  start: number | null;
  end: number | null;
  /** The plan item it comes from (bookings have none). */
  itemId?: string;
}

/** The calendar shows 07:00 – 22:00. */
export const DAY_START = 7 * 60;
export const DAY_END = 22 * 60;
/** Events without an end take an hour. */
const DEFAULT_LENGTH = 60;

const KIND_OF: Record<Category, EventKind> = {
  sightseeing: "sight",
  food: "food",
  transport: "transport",
  shopping: "shop",
  stay: "stay",
  other: "transport",
};

const minutes = (t: string | null | undefined): number | null => {
  if (!t) return null;
  const [h, m] = t.split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
};

/** How many 7-day pages a trip has (counted from its first day). */
export function weekCount(start: IsoDate, end: IsoDate): number {
  return Math.max(1, Math.ceil(daysInclusive(start, end) / 7));
}

/** The 7 dates on page `week` (1-based), some of them after the trip ends. */
export function weekDays(start: IsoDate, week: number): IsoDate[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, (week - 1) * 7 + i));
}

/** The page a date falls on. */
export function weekOf(start: IsoDate, day: IsoDate): number {
  return Math.floor((daysInclusive(start, day) - 1) / 7) + 1;
}

/** A day's activities and bookings as calendar events, timed ones in time order. */
export function eventsForDay(
  items: PlanItem[],
  bookings: Booking[],
  day: IsoDate,
): ScheduleEvent[] {
  const out: ScheduleEvent[] = [];
  for (const i of items) {
    if (i.day !== day) continue;
    const start = minutes(i.start_time);
    const end = minutes(i.end_time);
    out.push({
      key: i.id,
      itemId: i.id,
      title: i.title,
      kind: KIND_OF[i.category],
      start,
      end: start === null ? null : end !== null && end > start ? end : start + DEFAULT_LENGTH,
    });
  }
  // a ticket booked with "also add to the itinerary" is already there as an activity
  const planned = new Set(out.map((e) => `${e.title.trim().toLowerCase()}|${e.start}`));
  for (const e of eventsOn(bookings, day)) {
    const start = minutes(e.time);
    if (e.kind === "ticket" && planned.has(`${e.title.trim().toLowerCase()}|${start}`)) continue;
    out.push({
      key: `b-${e.key}`,
      title: e.title,
      kind: e.kind === "flight" ? "flight" : e.kind === "stay" ? "stay" : "sight",
      start,
      end: start === null ? null : start + DEFAULT_LENGTH,
    });
  }
  return out.sort((a, b) => (a.start ?? 9999) - (b.start ?? 9999));
}

export interface PlacedEvent extends ScheduleEvent {
  start: number;
  end: number;
  /** Side by side when events overlap: which column, out of how many. */
  lane: number;
  lanes: number;
}

/** Timed events with their columns: overlapping ones share the day's width. */
export function placeEvents(events: ScheduleEvent[]): PlacedEvent[] {
  const timed = events
    .filter((e): e is ScheduleEvent & { start: number; end: number } => e.start !== null)
    .sort((a, b) => a.start - b.start || b.end - a.end);
  const placed: PlacedEvent[] = [];
  let group: PlacedEvent[] = [];
  let groupEnd = -1;
  const close = () => {
    const lanes = Math.max(1, ...group.map((e) => e.lane + 1));
    for (const e of group) e.lanes = lanes;
    placed.push(...group);
    group = [];
  };
  for (const e of timed) {
    if (group.length && e.start >= groupEnd) close();
    // the first column free at this event's start
    const busy = new Set(group.filter((g) => g.end > e.start).map((g) => g.lane));
    let lane = 0;
    while (busy.has(lane)) lane++;
    group.push({ ...e, lane, lanes: 1 });
    groupEnd = Math.max(groupEnd, e.end);
  }
  if (group.length) close();
  return placed;
}

/** How far a week stretches for early or late events; anything beyond sits at the edge. */
const EARLIEST = 6 * 60;
const LATEST = 24 * 60;

/**
 * The hours a week's calendar covers: 07:00 – 22:00, stretched to whole hours for an early
 * start or a late dinner (06:00 at the earliest). A 00:15 flight doesn't add six empty hours:
 * it sits at the top edge, with its real time on it.
 */
export function hourRange(events: ScheduleEvent[]): { from: number; to: number } {
  let from = DAY_START;
  let to = DAY_END;
  for (const e of events) {
    if (e.start === null || e.end === null) continue;
    from = Math.min(from, Math.max(EARLIEST, Math.floor(e.start / 60) * 60));
    to = Math.max(to, Math.min(LATEST, Math.ceil(e.end / 60) * 60));
  }
  return { from, to };
}

/** "08:30" from minutes after midnight. */
export const clock = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
