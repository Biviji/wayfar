import { z } from "zod";
import { addDays, daysInclusive, type IsoDate } from "@/shared/lib/dates";
import type { Category, PlanItem, PlanItemInput } from "../api/itinerary";

export const CATEGORIES: { id: Category; label: string }[] = [
  { id: "sightseeing", label: "Sightseeing" },
  { id: "food", label: "Food" },
  { id: "transport", label: "Transport" },
  { id: "shopping", label: "Shopping" },
  { id: "stay", label: "Stay" },
  { id: "other", label: "Other" },
];

export const categoryLabel = (id: Category) => CATEGORIES.find((c) => c.id === id)?.label ?? id;

/** Every day of the trip, first to last. */
export function tripDays(start: IsoDate, end: IsoDate): IsoDate[] {
  const n = daysInclusive(start, end);
  return Array.from({ length: Math.max(0, n) }, (_, i) => addDays(start, i));
}

/** "08:30:00" → "08:30" */
export const hhmm = (time: string | null | undefined) => (time ? time.slice(0, 5) : "");

const fmt = (iso: IsoDate, options: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });

/** "Thu, 12 March" (the day's heading) */
export const dayTitle = (iso: IsoDate) =>
  `${fmt(iso, { weekday: "short" })}, ${fmt(iso, { day: "numeric", month: "long" })}`;
/** "Thu" and "12 Mar" (the day strip) */
export const dayChip = (iso: IsoDate) => ({
  weekday: fmt(iso, { weekday: "short" }),
  date: fmt(iso, { day: "numeric", month: "short" }),
});

/**
 * A day's activities in plan order, as the day's list shows them: by start time ("08:00"
 * before "09:00"), activities without a time last; ties keep their order. The map numbers
 * its pins by this order, so pin 1 is the day's first activity.
 */
export function inPlanOrder<T>(list: T[], time: (t: T) => string): T[] {
  return list
    .map((x, i) => ({ x, i, t: time(x) }))
    .sort((a, b) => {
      if (!a.t !== !b.t) return a.t ? -1 : 1;
      return a.t.localeCompare(b.t) || a.i - b.i;
    })
    .map((e) => e.x);
}

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const clock = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}:00`;

/** The end that keeps an activity's length at a new start (none past midnight). */
export function shiftEnd(
  start: string | null,
  oldStart: string | null,
  oldEnd: string | null,
): string | null {
  if (!start || !oldStart || !oldEnd) return null;
  const end = minutes(start) + (minutes(oldEnd) - minutes(oldStart));
  return end > minutes(start) && end < 24 * 60 ? clock(end) : null;
}

/**
 * A day's activities (in plan order) put in a new order, as the server does it: the day's
 * time slots stay, the activities move through them, each keeping its length. One moved
 * into an untimed slot loses its time.
 */
export function reorderDay(day: PlanItem[], ids: string[]): PlanItem[] {
  const slots = day.map((i) => i.start_time);
  const byId = new Map(day.map((i) => [i.id, i]));
  return ids.map((id, k) => {
    const item = byId.get(id)!;
    return {
      ...item,
      start_time: slots[k],
      end_time: shiftEnd(slots[k], item.start_time, item.end_time),
    };
  });
}

/** `ids` with `id` moved before or after `target`. */
export function moveId(ids: string[], id: string, target: string, where: "before" | "after") {
  if (id === target) return ids;
  const rest = ids.filter((x) => x !== id);
  const at = rest.indexOf(target) + (where === "after" ? 1 : 0);
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}

/** Roughly how far apart two points are, in metres (fine at city scale). */
export function metresBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const k = Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  return Math.hypot((a.lat - b.lat) * 111_000, (a.lng - b.lng) * 111_000 * k);
}

/**
 * The day the plan opens on: the first day with nothing planned yet (the next one to fill
 * in). With every day planned: today during the trip, else the first day.
 */
export function openingDay(days: IsoDate[], planned: (day: IsoDate) => boolean, today: IsoDate) {
  return days.find((d) => !planned(d)) ?? (days.includes(today) ? today : days[0]);
}

/** Items grouped by day, keeping the server's plan order inside each day. */
export function byDay(items: PlanItem[]): Map<IsoDate, PlanItem[]> {
  const map = new Map<IsoDate, PlanItem[]>();
  for (const item of items) map.set(item.day, [...(map.get(item.day) ?? []), item]);
  return map;
}

/* ---------------- the Add / Edit activity form ---------------- */

export const MESSAGES = {
  title: "Say what you're doing, e.g. Visit Senso-ji Temple",
  titleLong: "Use 120 characters or fewer",
  startFirst: "Add a start time first",
  endAfter: "The end time must be after the start",
  placeLong: "Use 200 characters or fewer",
  notesLong: "Use 1000 characters or fewer",
};

const text = z.string().transform((v) => v.trim().replace(/[ \t]+/g, " "));

export const activitySchema = z
  .object({
    title: text.pipe(z.string().min(1, MESSAGES.title).max(120, MESSAGES.titleLong)),
    category: z.enum(["sightseeing", "food", "transport", "shopping", "stay", "other"]),
    day: z.string().min(1),
    start: z.string(),
    end: z.string(),
    place: text.pipe(z.string().max(200, MESSAGES.placeLong)),
    notes: z
      .string()
      .transform((v) => v.trim())
      .pipe(z.string().max(1000, MESSAGES.notesLong)),
    onMap: z.boolean(),
    // set when the place was picked from the search: it shows as a pin on the map
    pin: z.object({ lat: z.number(), lng: z.number(), placeId: z.string().nullable() }).nullable(),
  })
  .superRefine((v, ctx) => {
    if (v.end && !v.start)
      ctx.addIssue({ code: "custom", path: ["end"], message: MESSAGES.startFirst });
    // "HH:MM" strings compare correctly as text
    else if (v.start && v.end && v.end <= v.start)
      ctx.addIssue({ code: "custom", path: ["end"], message: MESSAGES.endAfter });
  });

export type ActivityForm = z.input<typeof activitySchema>;
export type ActivityValues = z.output<typeof activitySchema>;

export const emptyActivity = (day: IsoDate): ActivityForm => ({
  title: "",
  category: "sightseeing",
  day,
  start: "",
  end: "",
  place: "",
  notes: "",
  onMap: true,
  pin: null,
});

export const itemToForm = (item: PlanItem): ActivityForm => ({
  title: item.title,
  category: item.category,
  day: item.day,
  start: hhmm(item.start_time),
  end: hhmm(item.end_time),
  place: item.place ?? "",
  notes: item.notes ?? "",
  onMap: item.on_map,
  pin:
    item.lat != null && item.lng != null
      ? { lat: item.lat, lng: item.lng, placeId: item.place_id ?? null }
      : null,
});

type SpotGroup = "sight" | "food" | "shop" | "transport" | "stay" | "other";

const SPOT_ACTIVITY: Record<SpotGroup, { verb: string; category: Category }> = {
  sight: { verb: "Visit", category: "sightseeing" },
  food: { verb: "Eat at", category: "food" },
  shop: { verb: "Shop at", category: "shopping" },
  transport: { verb: "Go to", category: "transport" },
  stay: { verb: "Stay at", category: "stay" },
  other: { verb: "Go to", category: "other" },
};

/**
 * A place clicked on the map, as a new activity: "Visit Sensō-ji", "Shop at Lawson", pinned
 * where it is. A dropped pin has no name yet: its address (if found) becomes the place.
 */
export const spotToActivity = (spot: {
  name: string;
  lat: number;
  lng: number;
  group: SpotGroup;
}): Partial<ActivityForm> => {
  const { verb, category } = SPOT_ACTIVITY[spot.group];
  return {
    title: spot.name ? `${verb} ${spot.name}`.slice(0, 120) : "",
    category,
    place: spot.name.slice(0, 200),
    pin: { lat: spot.lat, lng: spot.lng, placeId: null },
  };
};

/** The API body: blank optional fields are sent as null (which also clears them on edit). */
export const formToItem = (v: ActivityValues): PlanItemInput => ({
  title: v.title,
  category: v.category,
  day: v.day,
  start_time: v.start || null,
  end_time: v.end || null,
  place: v.place || null,
  notes: v.notes || null,
  // every activity with a pinned place shows on the map (the old on/off switch is gone)
  on_map: true,
  // a pin only goes with a place
  lat: v.place && v.pin ? v.pin.lat : null,
  lng: v.place && v.pin ? v.pin.lng : null,
  place_id: v.place && v.pin ? v.pin.placeId : null,
});

/** API field → form field, for server-side errors. */
export const SERVER_FIELDS = {
  title: "title",
  category: "category",
  day: "day",
  start_time: "start",
  end_time: "end",
  place: "place",
  notes: "notes",
} as const;
