import { z } from "zod";
import { addDays, daysInclusive, type IsoDate } from "@/shared/lib/dates";
import type { Booking, TicketType } from "../api/bookings";
import { dayChip, hhmm } from "./plan";

/** Create → Organize → Plan → Travel, for one trip (the shared Stepper). */
export const tripSteps = (tripId: string) => {
  const t = `/trips/${encodeURIComponent(tripId)}`;
  return [
    { label: "Create", href: `${t}/edit` },
    { label: "Organize", href: `${t}/organize` },
    { label: "Plan", href: `${t}/plan` },
    { label: "Travel", href: `${t}/travel` },
  ];
};

export const TICKET_TYPES: { id: TicketType; label: string }[] = [
  { id: "attraction", label: "Attraction" },
  { id: "tour", label: "Tour" },
  { id: "event", label: "Event / show" },
  { id: "transport_pass", label: "Transport pass" },
  { id: "other", label: "Other" },
];

const short = (iso: IsoDate) => {
  const c = dayChip(iso);
  return `${c.weekday}, ${c.date}`;
};
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const join = (parts: (string | number | null | undefined | false)[]) =>
  parts.filter((p) => p || p === 0).join(" · ");

export const nights = (b: Booking) =>
  b.start_date && b.end_date ? daysInclusive(b.start_date, b.end_date) - 1 : 0;

/** The line under a booking's name in the Organize lists. */
export function bookingSummary(b: Booking): string {
  switch (b.kind) {
    case "flight": {
      const route =
        b.from_place || b.to_place ? `${b.from_place ?? "?"} → ${b.to_place ?? "?"}` : null;
      const times = b.start_time
        ? `${hhmm(b.start_time)}${b.end_time ? ` → ${hhmm(b.end_time)}${b.end_date && b.end_date !== b.start_date ? " +1 day" : ""}` : ""}`
        : null;
      return join([
        b.start_date && short(b.start_date),
        times,
        route,
        b.reference && `Ref ${b.reference}`,
      ]);
    }
    case "stay":
      return join([
        b.start_date && b.end_date && `${short(b.start_date)} – ${short(b.end_date)}`,
        plural(nights(b), "night"),
        b.quantity && plural(b.quantity, "guest"),
        b.address,
      ]);
    case "ticket":
      return join([
        b.start_date && short(b.start_date),
        b.start_time && hhmm(b.start_time),
        b.quantity && plural(b.quantity, "ticket"),
        b.address,
      ]);
    default:
      return join([b.address, b.notes]);
  }
}

export interface DayEvent {
  key: string;
  time: string;
  title: string;
  detail: string;
  kind: Booking["kind"];
  /** Where it is, when its place was chosen on the map (a hotel, a venue). */
  lat?: number | null;
  lng?: number | null;
}

/** What's booked on a day of the plan: departures, arrivals, check-ins, check-outs, tickets. */
export function eventsOn(bookings: Booking[], day: IsoDate): DayEvent[] {
  const out: DayEvent[] = [];
  for (const b of bookings) {
    if (b.kind === "flight") {
      const route = [b.from_place, b.to_place].filter(Boolean).join(" → ");
      if (b.start_date === day)
        out.push({
          key: `${b.id}-dep`,
          time: hhmm(b.start_time),
          title: `Flight ${b.title}`,
          detail: route,
          kind: b.kind,
        });
      else if (b.end_date === day)
        out.push({
          key: `${b.id}-arr`,
          time: hhmm(b.end_time),
          title: `Flight ${b.title} lands`,
          detail: route,
          kind: b.kind,
        });
    } else if (b.kind === "stay") {
      if (b.start_date === day)
        out.push({
          key: `${b.id}-in`,
          time: hhmm(b.start_time),
          title: `Check in: ${b.title}`,
          detail: b.address ?? "",
          kind: b.kind,
          lat: b.lat,
          lng: b.lng,
        });
      if (b.end_date === day)
        out.push({
          key: `${b.id}-out`,
          time: hhmm(b.end_time),
          title: `Check out: ${b.title}`,
          detail: b.address ?? "",
          kind: b.kind,
          lat: b.lat,
          lng: b.lng,
        });
    } else if (b.kind === "ticket" && b.start_date === day) {
      out.push({
        key: b.id,
        time: hhmm(b.start_time),
        title: b.title,
        detail: join([b.quantity && plural(b.quantity, "ticket"), b.address]),
        kind: b.kind,
        lat: b.lat,
        lng: b.lng,
      });
    }
  }
  // timed first, in time order
  return out.sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
}

/** The dates a flight or stay may use: the trip plus a day either side (like the server). */
export const looseRange = (start: IsoDate, end: IsoDate) => ({
  min: addDays(start, -1),
  max: addDays(end, 1),
});

/* ---------------- forms ---------------- */

export const MESSAGES = {
  flightNumber: "Enter the flight number, e.g. MH 88",
  stayName: "Enter the hotel or property name",
  ticketName: "Enter what the ticket is for",
  placeName: "Enter the place's name",
  date: "Choose a date",
  checkOut: "Check-out must be after check-in",
  guests: "Enter 1 to 20 guests",
  tickets: "Enter 1 to 50 tickets",
};

const text = (max: number) =>
  z
    .string()
    .transform((v) => v.trim().replace(/\s+/g, " "))
    .pipe(z.string().max(max, `Use ${max} characters or fewer`));
const required = (message: string, max = 120) =>
  z
    .string()
    .transform((v) => v.trim().replace(/\s+/g, " "))
    .pipe(z.string().min(1, message).max(max, `Use ${max} characters or fewer`));
const count = (max: number, message: string) =>
  z.string().refine((v) => v === "" || (/^\d+$/.test(v) && +v >= 1 && +v <= max), message);
const orNull = (v: string) => v || null;

/** A spot chosen on the map for an address (a stay, a ticket, a place). */
const pinSchema = z
  .object({ lat: z.number(), lng: z.number(), placeId: z.string().nullable() })
  .nullable();
export type BookingPin = z.infer<typeof pinSchema>;
const pinBody = (p: BookingPin) => ({
  lat: p?.lat ?? null,
  lng: p?.lng ?? null,
  place_id: p?.placeId ?? null,
});
const pinOf = (b?: Booking): BookingPin =>
  b?.lat != null && b.lng != null ? { lat: b.lat, lng: b.lng, placeId: b.place_id ?? null } : null;

export const flightSchema = z.object({
  title: z
    .string()
    .transform((v) => v.trim().toUpperCase().replace(/\s+/g, " "))
    .pipe(z.string().regex(/^[A-Z0-9]{2,3} ?\d{1,4}[A-Z]?$/, MESSAGES.flightNumber)),
  date: z.string().min(1, MESSAGES.date),
  departs: z.string(),
  arrives: z.string(),
  from: text(80),
  to: text(80),
  reference: text(60),
});
export type FlightForm = z.input<typeof flightSchema>;

export const staySchema = z
  .object({
    title: required(MESSAGES.stayName),
    address: text(200),
    pin: pinSchema.default(null),
    checkIn: z.string().min(1, MESSAGES.date),
    checkInTime: z.string(),
    checkOut: z.string().min(1, MESSAGES.date),
    checkOutTime: z.string(),
    guests: count(20, MESSAGES.guests),
    reference: text(60),
  })
  .refine((v) => !v.checkIn || !v.checkOut || v.checkOut > v.checkIn, {
    path: ["checkOut"],
    message: MESSAGES.checkOut,
  });
export type StayForm = z.input<typeof staySchema>;

export const ticketSchema = z.object({
  title: required(MESSAGES.ticketName),
  type: z.enum(["attraction", "tour", "event", "transport_pass", "other"]),
  date: z.string().min(1, MESSAGES.date),
  time: z.string(),
  tickets: count(50, MESSAGES.tickets),
  location: text(200),
  pin: pinSchema.default(null),
  reference: text(60),
  addToPlan: z.boolean(),
});
export type TicketForm = z.input<typeof ticketSchema>;

export const placeSchema = z.object({
  title: required(MESSAGES.placeName),
  address: text(200),
  pin: pinSchema.default(null),
  notes: text(500),
});
export type PlaceForm = z.input<typeof placeSchema>;

/* form values ⇄ API bodies */

export const flightBody = (v: z.output<typeof flightSchema>) => ({
  title: v.title,
  start_date: v.date,
  start_time: orNull(v.departs),
  end_time: orNull(v.arrives),
  from_place: orNull(v.from),
  to_place: orNull(v.to),
  reference: orNull(v.reference),
});
export const flightForm = (b?: Booking, day = ""): FlightForm => ({
  title: b?.title ?? "",
  date: b?.start_date ?? day,
  departs: hhmm(b?.start_time),
  arrives: hhmm(b?.end_time),
  from: b?.from_place ?? "",
  to: b?.to_place ?? "",
  reference: b?.reference ?? "",
});

export const stayBody = (v: z.output<typeof staySchema>) => ({
  title: v.title,
  address: orNull(v.address),
  ...pinBody(v.address ? v.pin : null),
  start_date: v.checkIn,
  start_time: orNull(v.checkInTime),
  end_date: v.checkOut,
  end_time: orNull(v.checkOutTime),
  quantity: v.guests ? Number(v.guests) : null,
  reference: orNull(v.reference),
});
export const stayForm = (b?: Booking, start = "", end = ""): StayForm => ({
  title: b?.title ?? "",
  address: b?.address ?? "",
  pin: pinOf(b),
  checkIn: b?.start_date ?? start,
  checkInTime: hhmm(b?.start_time),
  checkOut: b?.end_date ?? end,
  checkOutTime: hhmm(b?.end_time),
  guests: b?.quantity ? String(b.quantity) : "",
  reference: b?.reference ?? "",
});

export const ticketBody = (v: z.output<typeof ticketSchema>, editing: boolean) => ({
  title: v.title,
  subtype: v.type,
  start_date: v.date,
  start_time: orNull(v.time),
  quantity: v.tickets ? Number(v.tickets) : null,
  address: orNull(v.location),
  ...pinBody(v.location ? v.pin : null),
  reference: orNull(v.reference),
  // only when adding: editing a ticket never adds a second copy to the plan
  add_to_plan: !editing && v.addToPlan,
});
export const ticketForm = (b?: Booking, day = ""): TicketForm => ({
  title: b?.title ?? "",
  type: b?.subtype ?? "attraction",
  date: b?.start_date ?? day,
  time: hhmm(b?.start_time),
  tickets: b?.quantity ? String(b.quantity) : "",
  location: b?.address ?? "",
  pin: pinOf(b),
  reference: b?.reference ?? "",
  addToPlan: !b,
});

export const placeBody = (v: z.output<typeof placeSchema>) => ({
  title: v.title,
  address: orNull(v.address),
  ...pinBody(v.address ? v.pin : null),
  notes: orNull(v.notes),
});
export const placeForm = (b?: Booking): PlaceForm => ({
  title: b?.title ?? "",
  address: b?.address ?? "",
  pin: pinOf(b),
  notes: b?.notes ?? "",
});

/** "FRA Frankfurt" → "FRA"; anything without an airport code stays as it is. */
const placeCode = (p: string | null | undefined) => (p ? (/^[A-Z]{3}\b/.exec(p)?.[0] ?? p) : "");

export interface FlightLeg {
  date: IsoDate;
  /** "KUL → NRT" */
  route: string;
}

/** What the Travel overview shows from the bookings and the day plan. */
export interface TravelSummary {
  outbound: FlightLeg | null;
  /** The last flight, when there is more than one. */
  inbound: FlightLeg | null;
  flights: number;
  stays: number;
  tickets: number;
  /** Days of the plan with at least one activity. */
  plannedDays: number;
}

export function travelSummary(bookings: Booking[], planDays: IsoDate[]): TravelSummary {
  const flights = bookings
    .filter((b) => b.kind === "flight" && b.start_date)
    .sort((a, b) =>
      `${a.start_date}${a.start_time ?? ""}`.localeCompare(`${b.start_date}${b.start_time ?? ""}`),
    );
  const leg = (b: Booking | undefined): FlightLeg | null =>
    b?.start_date
      ? {
          date: b.start_date,
          route: [placeCode(b.from_place), placeCode(b.to_place)].filter(Boolean).join(" → "),
        }
      : null;
  return {
    outbound: leg(flights[0]),
    inbound: flights.length > 1 ? leg(flights[flights.length - 1]) : null,
    flights: flights.length,
    stays: bookings.filter((b) => b.kind === "stay").length,
    tickets: bookings.filter((b) => b.kind === "ticket").length,
    plannedDays: new Set(planDays).size,
  };
}
