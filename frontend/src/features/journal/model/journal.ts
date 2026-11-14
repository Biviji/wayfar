import { addDays, daysInclusive, type IsoDate } from "@/shared/lib/dates";
import type { JournalDay } from "../api/journal";

/**
 * A day of the journal:
 * - upcoming: still ahead (can't be written yet);
 * - today: the trip's today (shown open, with "Today");
 * - done: has a note, a place or a photo;
 * - empty: past and never filled (shown open, so it can still be filled in).
 */
export type DayState = "upcoming" | "today" | "done" | "empty";

export function dayState(day: IsoDate, today: IsoDate, entry: JournalDay | undefined): DayState {
  if (day > today) return "upcoming";
  const filled =
    !!entry && (entry.note.trim() !== "" || entry.photos.length > 0 || entry.places.length > 0);
  if (filled) return "done";
  return day === today ? "today" : "empty";
}

/** Every day of the trip. */
export const tripDays = (start: IsoDate, end: IsoDate): IsoDate[] =>
  Array.from({ length: daysInclusive(start, end) }, (_, i) => addDays(start, i));

/** By default: every day up to today, then two days ahead (or the first three before the trip). */
export function shownDays(days: IsoDate[], today: IsoDate, all: boolean): IsoDate[] {
  if (all) return days;
  const past = days.filter((d) => d <= today);
  const ahead = days.filter((d) => d > today).slice(0, past.length ? 2 : 3);
  return [...past, ...ahead];
}

/** Days with something in them, for "filled / total". */
export const filledDays = (days: IsoDate[], entries: JournalDay[]) => {
  const byDay = new Map(entries.map((e) => [e.day, e]));
  return days.filter((d) => {
    const e = byDay.get(d);
    return !!e && (e.note.trim() !== "" || e.photos.length > 0 || e.places.length > 0);
  }).length;
};
