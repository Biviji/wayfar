import { describe, expect, it } from "vitest";
import type { Booking } from "../api/bookings";
import type { PlanItem } from "../api/itinerary";
import {
  clock,
  eventsForDay,
  hourRange,
  placeEvents,
  weekCount,
  weekDays,
  weekOf,
} from "./schedule";

const item = (over: Partial<PlanItem>): PlanItem =>
  ({
    id: "i1",
    trip_id: "t",
    day: "2026-03-12",
    start_time: null,
    end_time: null,
    title: "Thing",
    category: "sightseeing",
    place: null,
    notes: null,
    lat: null,
    lng: null,
    place_id: null,
    on_map: true,
    created_at: "",
    updated_at: "",
    ...over,
  }) as PlanItem;

describe("weeks", () => {
  it("pages a 15-day trip into 3 weeks of 7 days", () => {
    expect(weekCount("2026-03-12", "2026-03-26")).toBe(3);
    expect(weekCount("2026-03-12", "2026-03-12")).toBe(1);
    expect(weekDays("2026-03-12", 3)[0]).toBe("2026-03-26");
    expect(weekDays("2026-03-12", 1)).toHaveLength(7);
    expect(weekOf("2026-03-12", "2026-03-18")).toBe(1);
    expect(weekOf("2026-03-12", "2026-03-19")).toBe(2);
  });
});

describe("events of a day", () => {
  it("gives activities an hour when they have no end, and keeps untimed ones", () => {
    const events = eventsForDay(
      [
        item({ id: "a", start_time: "09:00:00", end_time: "11:30:00", category: "food" }),
        item({ id: "b", start_time: "08:30:00" }),
        item({ id: "c" }),
        item({ id: "d", day: "2026-03-13", start_time: "10:00:00" }),
      ],
      [],
      "2026-03-12",
    );
    expect(events.map((e) => e.key)).toEqual(["b", "a", "c"]);
    expect(events[0]).toMatchObject({ start: 510, end: 570, kind: "sight" });
    expect(events[1]).toMatchObject({ start: 540, end: 690, kind: "food" });
    expect(events[2].start).toBeNull();
  });

  it("adds flights and check-ins from the bookings", () => {
    const flight = {
      id: "f",
      kind: "flight",
      title: "MH 88",
      from_place: "KUL",
      to_place: "NRT",
      start_date: "2026-03-12",
      start_time: "08:30:00",
      end_date: "2026-03-12",
      end_time: "16:00:00",
    } as unknown as Booking;
    const [e] = eventsForDay([], [flight], "2026-03-12");
    expect(e).toMatchObject({ kind: "flight", start: 510, title: "Flight MH 88" });
  });
});

describe("tickets added to the plan", () => {
  it("show once, as the activity", () => {
    const ticket = {
      id: "t1",
      kind: "ticket",
      title: "teamLab Planets",
      start_date: "2026-03-14",
      start_time: "10:30:00",
      quantity: 2,
    } as unknown as Booking;
    const events = eventsForDay(
      [item({ id: "a", day: "2026-03-14", title: "teamLab Planets", start_time: "10:30:00" })],
      [ticket],
      "2026-03-14",
    );
    expect(events.map((e) => e.key)).toEqual(["a"]);
    // a ticket that isn't in the plan still shows
    expect(eventsForDay([], [ticket], "2026-03-14")).toHaveLength(1);
  });
});

describe("overlapping events", () => {
  it("share the width, and stay full width when apart", () => {
    const placed = placeEvents([
      { key: "a", title: "", kind: "sight", start: 540, end: 660 },
      { key: "b", title: "", kind: "food", start: 600, end: 660 },
      { key: "c", title: "", kind: "food", start: 720, end: 780 },
      { key: "d", title: "", kind: "food", start: null, end: null },
    ]);
    expect(placed.map((p) => [p.key, p.lane, p.lanes])).toEqual([
      ["a", 0, 2],
      ["b", 1, 2],
      ["c", 0, 1],
    ]);
    expect(clock(510)).toBe("08:30");
  });

  it("stretch the week a little for early or late plans, not to midnight", () => {
    const ev = (start: number, end: number) => ({
      key: "x",
      title: "",
      kind: "sight" as const,
      start,
      end,
    });
    expect(hourRange([ev(540, 600)])).toEqual({ from: 420, to: 1320 });
    expect(hourRange([ev(390, 450)])).toEqual({ from: 360, to: 1320 });
    expect(hourRange([ev(15, 75)])).toEqual({ from: 360, to: 1320 });
    expect(hourRange([ev(1290, 1410)])).toEqual({ from: 420, to: 1440 });
  });
});
