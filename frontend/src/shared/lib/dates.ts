/**
 * Calendar-date helpers on "YYYY-MM-DD" strings. Dates are handled in UTC so a day never
 * shifts because of the person's time zone.
 */

export type IsoDate = string;

export const toUtc = (iso: IsoDate) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};

export const fromUtc = (ms: number): IsoDate => new Date(ms).toISOString().slice(0, 10);

export const addDays = (iso: IsoDate, days: number) => fromUtc(toUtc(iso) + days * 86_400_000);

/** Inclusive day count: 12 Mar → 26 Mar is 15 days (14 nights). */
export const daysInclusive = (start: IsoDate, end: IsoDate) =>
  Math.round((toUtc(end) - toUtc(start)) / 86_400_000) + 1;

/** Local "today" as YYYY-MM-DD. */
export function todayIso(now = new Date()): IsoDate {
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${m}-${d}`;
}

const fmt = (iso: IsoDate, options: Intl.DateTimeFormatOptions) =>
  new Date(toUtc(iso)).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });

/** "Thu, 12 Mar 2026" */
export const formatDay = (iso: IsoDate) =>
  fmt(iso, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
/** "12 Mar" (compact fields) */
export const formatDayShort = (iso: IsoDate) => fmt(iso, { day: "numeric", month: "short" });
/** "Thursday, 12 March 2026" (screen readers) */
export const formatDayLong = (iso: IsoDate) =>
  fmt(iso, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
/** "March 2026" */
export const formatMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 1)).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/** Weeks of a month, Monday first; null for padding cells. */
export function monthGrid(year: number, month: number): (IsoDate | null)[][] {
  const first = new Date(Date.UTC(year, month, 1));
  const lead = (first.getUTCDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (IsoDate | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(fromUtc(Date.UTC(year, month, d)));
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}
