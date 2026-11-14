import { describe, expect, it } from "vitest";
import type { PlanItem } from "../api/itinerary";
import {
  activitySchema,
  byDay,
  dayTitle,
  emptyActivity,
  itemToForm,
  formToItem,
  hhmm,
  inPlanOrder,
  MESSAGES,
  moveId,
  openingDay,
  reorderDay,
  shiftEnd,
  spotToActivity,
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
      lat: null,
      lng: null,
      place_id: null,
    });
  });

  it("sends a picked place's pin, and none once the place is cleared", () => {
    const pin = { lat: 35.7134, lng: 139.7955, placeId: "poi.55138918" };
    const base = { ...emptyActivity("2026-03-12"), title: "Temple", pin };
    const picked = formToItem(activitySchema.parse({ ...base, place: "Sensō-ji" }));
    expect(picked).toMatchObject({ place: "Sensō-ji", lat: 35.7134, lng: 139.7955 });
    expect(picked.place_id).toBe("poi.55138918");
    const cleared = formToItem(activitySchema.parse({ ...base, place: "  " }));
    expect(cleared).toMatchObject({ place: null, lat: null, lng: null, place_id: null });
  });

  it("reads a saved pin back into the form", () => {
    const item = {
      id: "1",
      trip_id: "t",
      day: "2026-03-12",
      start_time: null,
      end_time: null,
      title: "Temple",
      category: "sightseeing" as const,
      place: "Sensō-ji",
      notes: null,
      lat: 35.7,
      lng: 139.8,
      place_id: null,
      on_map: true,
      created_at: "",
      updated_at: "",
    };
    expect(itemToForm(item).pin).toEqual({ lat: 35.7, lng: 139.8, placeId: null });
    expect(itemToForm({ ...item, lat: null, lng: null }).pin).toBeNull();
  });

  it("turns a sight clicked on the map into a pinned activity", () => {
    const at = { lat: 35.7162, lng: 139.7589 };
    expect(spotToActivity({ name: "Ueno Zoo", group: "sight", ...at })).toEqual({
      title: "Visit Ueno Zoo",
      category: "sightseeing",
      place: "Ueno Zoo",
      pin: { ...at, placeId: null },
    });
    expect(spotToActivity({ name: "Ichiran", group: "food", ...at })).toMatchObject({
      title: "Eat at Ichiran",
      category: "food",
    });
    expect(spotToActivity({ name: "Ameyoko", group: "shop", ...at }).category).toBe("shopping");
    expect(spotToActivity({ name: "Lawson", group: "shop", ...at }).title).toBe("Shop at Lawson");
    expect(spotToActivity({ name: "Ueno", group: "transport", ...at })).toMatchObject({
      title: "Go to Ueno",
      category: "transport",
    });
    expect(spotToActivity({ name: "Hotel Gracery", group: "stay", ...at }).category).toBe("stay");
    // a dropped pin: no name yet, the traveller says what they'll do there
    expect(spotToActivity({ name: "", group: "other", ...at })).toMatchObject({
      title: "",
      place: "",
      pin: { ...at, placeId: null },
    });
  });

  it("puts a day's activities in plan order, untimed last, for the map's numbers", () => {
    const day = [
      { t: "", name: "Lunch at cafe" },
      { t: "09:00", name: "Travel to hotel" },
      { t: "08:00", name: "Arrive" },
      { t: "", name: "Walk" },
    ];
    expect(inPlanOrder(day, (x) => x.t).map((x) => x.name)).toEqual([
      "Arrive",
      "Travel to hotel",
      "Lunch at cafe",
      "Walk",
    ]);
  });

  it("moves activities through the day's time slots, keeping their length", () => {
    const base = {
      trip_id: "t",
      day: "2026-11-12",
      category: "other" as const,
      place: null,
      notes: null,
      lat: null,
      lng: null,
      place_id: null,
      on_map: true,
      created_at: "",
      updated_at: "",
    };
    const day = [
      { ...base, id: "arrive", title: "Arrive", start_time: "08:00:00", end_time: "08:30:00" },
      { ...base, id: "hotel", title: "Hotel", start_time: "09:00:00", end_time: null },
      { ...base, id: "lunch", title: "Lunch", start_time: null, end_time: null },
    ];
    const ids = moveId(["arrive", "hotel", "lunch"], "hotel", "arrive", "before");
    expect(ids).toEqual(["hotel", "arrive", "lunch"]);
    expect(reorderDay(day, ids).map((i) => [i.id, i.start_time, i.end_time])).toEqual([
      ["hotel", "08:00:00", null],
      ["arrive", "09:00:00", "09:30:00"],
      ["lunch", null, null],
    ]);
    // into the untimed slot: no time
    expect(reorderDay(day, ["hotel", "lunch", "arrive"])[2]).toMatchObject({
      start_time: null,
      end_time: null,
    });
    expect(moveId(["a", "b", "c"], "a", "c", "after")).toEqual(["b", "c", "a"]);
  });

  it("drops an end that would pass midnight", () => {
    expect(shiftEnd("09:00:00", "08:00:00", "10:00:00")).toBe("11:00:00");
    expect(shiftEnd("22:00:00", "08:00:00", "11:00:00")).toBeNull();
    expect(shiftEnd(null, "08:00:00", "09:00:00")).toBeNull();
  });

  it("opens on the next day to fill in", () => {
    const days = ["2026-11-12", "2026-11-13", "2026-11-14"];
    const planned = (set: string[]) => (d: string) => set.includes(d);
    // the 12th is planned: the 13th is next, even when today is the 14th
    expect(openingDay(days, planned(["2026-11-12"]), "2026-11-14")).toBe("2026-11-13");
    expect(openingDay(days, planned([]), "2026-11-14")).toBe("2026-11-12");
    // all planned: today during the trip, else the first day
    expect(openingDay(days, planned(days), "2026-11-13")).toBe("2026-11-13");
    expect(openingDay(days, planned(days), "2027-01-01")).toBe("2026-11-12");
  });
});
