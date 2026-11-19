import { describe, expect, it } from "vitest";
import type { Activity } from "../api/feed";
import { activityVerb, photoGrid } from "./feed";

const base = {
  kind: "journal",
  day_number: 2,
  photos: [],
  note: "",
  places: [],
  trip: { state: "past" },
} as unknown as Activity;

describe("activityVerb", () => {
  it("says what was added to the journal day", () => {
    expect(activityVerb({ ...base, photos: ["a", "b"] })).toBe("added 2 photos to Day 2 of");
    expect(activityVerb({ ...base, photos: ["a"], note: "x" })).toBe("added 1 photo to Day 2 of");
    expect(activityVerb({ ...base, note: "Lovely" })).toBe("wrote about Day 2 of");
    expect(activityVerb({ ...base, places: ["Senso-ji"] })).toBe("added 1 place to Day 2 of");
  });
  it("says where a shared trip stands", () => {
    const trip = (state: string) =>
      activityVerb({ ...base, kind: "trip", trip: { state } } as unknown as Activity);
    expect(trip("upcoming")).toBe("is planning a trip");
    expect(trip("ongoing")).toBe("is travelling now");
    expect(trip("past")).toBe("finished a trip");
  });
});

describe("photoGrid", () => {
  it("shows four and counts the rest", () => {
    expect(photoGrid(["1", "2", "3", "4", "5", "6"])).toEqual({
      shown: ["1", "2", "3", "4"],
      more: 2,
    });
    expect(photoGrid(["1"])).toEqual({ shown: ["1"], more: 0 });
  });
});
