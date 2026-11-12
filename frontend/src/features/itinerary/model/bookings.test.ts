import { describe, expect, it } from "vitest";
import type { Booking } from "../api/bookings";
import {
  bookingSummary,
  eventsOn,
  flightSchema,
  MESSAGES,
  staySchema,
  travelSummary,
  ticketBody,
  ticketSchema,
  ticketForm,
} from "./bookings";

const booking = (b: Partial<Booking>) =>
  ({
    id: "b",
    trip_id: "t",
    title: "x",
    subtype: null,
    start_date: null,
    start_time: null,
    end_date: null,
    end_time: null,
    from_place: null,
    to_place: null,
    address: null,
    reference: null,
    quantity: null,
    notes: null,
    created_at: "",
    updated_at: "",
    ...b,
  }) as Booking;

const flight = booking({
  id: "f",
  kind: "flight",
  title: "LH 714",
  start_date: "2026-11-14",
  start_time: "21:40:00",
  end_date: "2026-11-15",
  end_time: "17:35:00",
  from_place: "FRA",
  to_place: "HND",
});
const stay = booking({
  id: "s",
  kind: "stay",
  title: "Granbell",
  start_date: "2026-11-15",
  start_time: "15:00:00",
  end_date: "2026-11-20",
  quantity: 2,
});

describe("bookings model", () => {
  it("summarises each kind in one line", () => {
    expect(bookingSummary(flight)).toBe("Sat, 14 Nov · 21:40 → 17:35 +1 day · FRA → HND");
    expect(bookingSummary(stay)).toBe("Sun, 15 Nov – Fri, 20 Nov · 5 nights · 2 guests");
  });

  it("lists what happens on a day, in time order", () => {
    expect(eventsOn([flight, stay], "2026-11-14").map((e) => e.title)).toEqual(["Flight LH 714"]);
    expect(eventsOn([flight, stay], "2026-11-15").map((e) => [e.time, e.title])).toEqual([
      ["15:00", "Check in: Granbell"],
      ["17:35", "Flight LH 714 lands"],
    ]);
    expect(eventsOn([flight, stay], "2026-11-20").map((e) => e.title)).toEqual([
      "Check out: Granbell",
    ]);
    expect(eventsOn([flight, stay], "2026-11-17")).toEqual([]);
  });

  it("checks the forms like the server does", () => {
    const f = flightSchema.safeParse({
      title: "hello world",
      date: "2026-11-14",
      departs: "",
      arrives: "",
      from: "",
      to: "",
      reference: "",
    });
    expect(f.success ? null : f.error.issues[0].message).toBe(MESSAGES.flightNumber);
    const ok = flightSchema.parse({
      title: " lh714 ",
      date: "2026-11-14",
      departs: "",
      arrives: "",
      from: "",
      to: "",
      reference: "",
    });
    expect(ok.title).toBe("LH714");
    const s = staySchema.safeParse({
      title: "Hotel",
      address: "",
      checkIn: "2026-11-15",
      checkInTime: "",
      checkOut: "2026-11-15",
      checkOutTime: "",
      guests: "",
      reference: "",
    });
    expect(s.success ? null : s.error.issues[0].message).toBe(MESSAGES.checkOut);
  });

  it("only adds a ticket to the plan when it is new", () => {
    const values = ticketSchema.parse({ ...ticketForm(undefined, "2026-11-16"), title: "teamLab" });
    expect(ticketBody(values, false).add_to_plan).toBe(true);
    expect(ticketBody(values, true).add_to_plan).toBe(false);
  });
});

describe("travelSummary", () => {
  const flight = (id: string, date: string, from: string, to: string) =>
    ({
      id,
      kind: "flight",
      title: id,
      start_date: date,
      start_time: "10:00",
      from_place: from,
      to_place: to,
    }) as Booking;
  it("takes the first and last flight as the legs, with airport codes", () => {
    const s = travelSummary(
      [
        flight("b", "2026-03-26", "NRT Tokyo Narita", "KUL Kuala Lumpur"),
        flight("a", "2026-03-12", "KUL Kuala Lumpur", "NRT Tokyo Narita"),
        { id: "s", kind: "stay" } as Booking,
      ],
      ["2026-03-12", "2026-03-12", "2026-03-13"],
    );
    expect(s.outbound).toEqual({ date: "2026-03-12", route: "KUL → NRT" });
    expect(s.inbound).toEqual({ date: "2026-03-26", route: "NRT → KUL" });
    expect([s.flights, s.stays, s.tickets, s.plannedDays]).toEqual([2, 1, 0, 2]);
  });
  it("has no return leg with a single flight", () => {
    const s = travelSummary([flight("a", "2026-03-12", "Berlin", "Paris")], []);
    expect(s.outbound?.route).toBe("Berlin → Paris");
    expect(s.inbound).toBeNull();
  });
});
