import { daysInclusive, todayIso, toUtc } from "@/shared/lib/dates";
import type { Trip, Visibility } from "../api/trips";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const parts = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m: MONTHS[m - 1], d };
};

/** "12 – 26 Mar 2026", "28 Feb – 3 Mar 2026", "28 Dec 2026 – 4 Jan 2027". */
export function formatRange(start: string, end: string): string {
  const a = parts(start);
  const b = parts(end);
  if (a.y === b.y && a.m === b.m) return `${a.d} – ${b.d} ${b.m} ${b.y}`;
  if (a.y === b.y) return `${a.d} ${a.m} – ${b.d} ${b.m} ${b.y}`;
  return `${a.d} ${a.m} ${a.y} – ${b.d} ${b.m} ${b.y}`;
}

/** "Mar 2026" for past trip rows. */
export function formatMonth(iso: string): string {
  const p = parts(iso);
  return `${p.m} ${p.y}`;
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Badge on upcoming trips: "Today", "Tomorrow", "In 3 days", "In 5 weeks", "In 7 months". */
export function countdown(start: string, today = todayIso()): string {
  const days = Math.round((toUtc(start) - toUtc(today)) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 14) return `In ${days} days`;
  if (days < 60) return `In ${Math.round(days / 7)} weeks`;
  const months = Math.round(days / 30.4);
  return months < 12 ? `In ${months} months` : `In ${plural(Math.round(days / 365), "year")}`;
}

/** "Day 3 of 15" while travelling. */
export function dayOfTrip(trip: Trip, today = todayIso()): string | null {
  if (!trip.start_date || !trip.end_date) return null;
  const n = daysInclusive(trip.start_date, today);
  return `Day ${n} of ${trip.days}`;
}

export const VISIBILITY: Record<Visibility, { label: string; hint: string }> = {
  private: { label: "Private", hint: "Only you can see it" },
  followers: { label: "Followers", hint: "People who follow you can see it" },
  public: { label: "Public", hint: "Anyone on Wayfar can see it on your profile" },
};

/** Entry rule labels (same wording as the visa check). */
const VISA_LABELS: Record<string, string> = {
  own_country: "Your country",
  free_movement: "Free movement",
  visa_free: "Visa-free",
  visa_on_arrival: "Visa on arrival",
  eta: "ETA",
  evisa: "e-Visa",
  visa_required: "Visa required",
  no_admission: "Entry not allowed",
};

export type VisaTone = "ok" | "info" | "violet" | "bad" | "neutral";

/** Pill for a trip's visa line. Unverified rules say so: never shown as certain. */
export function visaPill(visa: Trip["visa"]): { text: string; tone: VisaTone } | null {
  if (!visa) return null;
  if (!visa.status) return { text: "No visa data", tone: "neutral" };
  const label = VISA_LABELS[visa.status] ?? visa.status;
  const stay =
    visa.max_stay_days && ["visa_free", "visa_on_arrival", "eta", "evisa"].includes(visa.status)
      ? ` · ${plural(visa.max_stay_days, "day")}`
      : "";
  const tone: VisaTone = ["own_country", "free_movement", "visa_free"].includes(visa.status)
    ? "ok"
    : visa.status === "visa_on_arrival"
      ? "info"
      : ["eta", "evisa"].includes(visa.status)
        ? "violet"
        : "bad";
  return { text: `${label}${stay}${visa.verified ? "" : " (unconfirmed)"}`, tone };
}

/** Second pill: does the trip fit the stay limit? */
export function fitPill(trip: Trip): { text: string; tone: VisaTone } | null {
  const v = trip.visa;
  if (!v || !trip.days) return null;
  if (v.fit === "too_long" && v.max_stay_days)
    return { text: `Longer than ${plural(v.max_stay_days, "day")}`, tone: "bad" };
  if (v.fit === "fits") return { text: "Stay fits", tone: "ok" };
  return null;
}

/** The visa check URL for this trip, with the dates filled in. */
export function visaCheckHref(trip: Trip): string {
  const q = new URLSearchParams({ to: trip.destination });
  if (trip.visa) q.set("from", trip.visa.passport);
  if (trip.start_date) q.set("depart", trip.start_date);
  if (trip.end_date) q.set("return", trip.end_date);
  return `/visa-check?${q}`;
}

/**
 * Cover photos by destination: the ones chosen for Wayfar live in public/images/countries,
 * named after the country; the older small ones are still in public/images/visa.
 */
const COVER_PHOTOS: Record<string, string> = {
  AE: "visa/ae.jpg",
  AF: "countries/afghanistan.jpg",
  CN: "countries/china.jpg",
  FR: "visa/fr.jpg",
  GE: "visa/ge.jpg",
  ID: "visa/id.jpg",
  IN: "visa/in.jpg",
  JP: "countries/japan.jpg",
  KP: "countries/north-korea.jpg",
  KR: "countries/south-korea.jpg",
  MY: "countries/malaysia.jpg",
  NL: "countries/netherlands.jpg",
  TH: "visa/th.jpg",
  TR: "visa/tr.jpg",
  US: "visa/us.jpg",
  VN: "visa/vn.jpg",
};

/** Which part of a photo the header shows, when its middle isn't the best part. */
export const COVER_FOCUS: Record<string, string> = {
  KP: "center 12%", // the towers with their domes
  KR: "center 78%", // the skyline under the sky
  MY: "center 22%", // the Petronas Towers with their spires
};

/** Cover photo for a trip's destination, or null when we don't have one. */
export function coverPhoto(code: string): string | null {
  const file = COVER_PHOTOS[code.toUpperCase()];
  return file ? `/images/${file}` : null;
}

/** Create → Organize → Plan → Travel (the shared Stepper). Without an id nothing links yet. */
export function tripSteps(tripId?: string) {
  const t = tripId ? `/trips/${encodeURIComponent(tripId)}` : null;
  return [
    { label: "Create", href: t ? `${t}/edit` : undefined },
    { label: "Organize", href: t ? `${t}/organize` : undefined },
    { label: "Plan", href: t ? `${t}/plan` : undefined },
    { label: "Travel", href: t ?? undefined },
  ];
}
