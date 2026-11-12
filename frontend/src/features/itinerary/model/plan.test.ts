import { describe, expect, it } from "vitest";
import type { PlanItem } from "../api/itinerary";
import {
  activitySchema,
  byDay,
  dayTitle,
  emptyActivity,
  formToItem,
  hhmm,
  MESSAGES,
  tripDays,
} from "./plan";

const errorsOf = (values: object) => {
  const r = activitySchema.safeParse(values);
  return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [i.path[0], i.message]));
};

describe("plan model", () => {
  it("lists every day of the trip", () => {
    expect(tripDays("2026-03-30", "2026-04-02")).toEqual([
      "2026-03-30",
      "2026-03-31",
      "2026-04-01",
      "2026-04-02",
    ]);
    expect(tripDays("2026-03-12", "2026-03-12")).toEqual(["2026-03-12"]);
  });

  it("formats times and day headings", () => {
    expect(hhmm("08:30:00")).toBe("08:30");
    expect(hhmm(null)).toBe("");
    expect(dayTitle("2026-03-12")).toBe("Thu, 12 March");
  });

  it("groups items by day in plan order", () => {
    const item = (id: string, day: string) => ({ id, day }) as PlanItem;
    const days = byDay([item("a", "2026-03-12"), item("b", "2026-03-13"), item("c", "2026-03-12")]);
    expect(days.get("2026-03-12")?.map((i) => i.id)).toEqual(["a", "c"]);
  });

  it("checks the activity form like the server does", () => {
    const base = { ...emptyActivity("2026-03-12"), title: "Visit Senso-ji" };
    expect(errorsOf({ ...base, title: "   " })).toEqual({ title: MESSAGES.title });
    expect(errorsOf({ ...base, end: "11:00" })).toEqual({ end: MESSAGES.startFirst });
    expect(errorsOf({ ...base, start: "12:00", end: "11:00" })).toEqual({ end: MESSAGES.endAfter });
    expect(errorsOf({ ...base, place: "x".repeat(201) })).toEqual({ place: MESSAGES.placeLong });
    expect(errorsOf({ ...base, start: "10:00", end: "12:00" })).toEqual({});
  });

  it("sends blank optional fields as null", () => {
    const values = activitySchema.parse({ ...emptyActivity("2026-03-12"), title: " Lunch  out " });
    expect(formToItem(values)).toEqual({
      title: "Lunch out",
      category: "sightseeing",
      day: "2026-03-12",
      start_time: null,
      end_time: null,
      place: null,
      notes: null,
      on_map: true,
    });
  });
});
