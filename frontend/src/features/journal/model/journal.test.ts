import { describe, expect, it } from "vitest";
import type { JournalDay } from "../api/journal";
import { dayState, filledDays, shownDays, tripDays } from "./journal";

const entry = (over: Partial<JournalDay>): JournalDay =>
  ({ day: "2026-03-12", title: null, note: "", places: [], photos: [], ...over }) as JournalDay;

describe("journal days", () => {
  it("are upcoming, today, done or empty", () => {
    const today = "2026-03-13";
    expect(dayState("2026-03-14", today, undefined)).toBe("upcoming");
    expect(dayState("2026-03-13", today, undefined)).toBe("today");
    expect(dayState("2026-03-12", today, undefined)).toBe("empty");
    expect(dayState("2026-03-12", today, entry({ note: "Arrival" }))).toBe("done");
    expect(dayState("2026-03-12", today, entry({ places: ["Shinjuku"] }))).toBe("done");
    // a title alone isn't something written
    expect(dayState("2026-03-12", today, entry({ title: "Arrival" }))).toBe("empty");
    // filled today: shown like a done day
    expect(dayState("2026-03-13", today, entry({ note: "x" }))).toBe("done");
  });

  it("show every day up to today and two ahead, unless all are asked for", () => {
    const days = tripDays("2026-03-12", "2026-03-26");
    expect(days).toHaveLength(15);
    expect(shownDays(days, "2026-03-13", false)).toEqual([
      "2026-03-12",
      "2026-03-13",
      "2026-03-14",
      "2026-03-15",
    ]);
    // before the trip: the first three
    expect(shownDays(days, "2026-03-01", false)).toHaveLength(3);
    expect(shownDays(days, "2026-03-13", true)).toHaveLength(15);
  });

  it("count the filled days", () => {
    const days = tripDays("2026-03-12", "2026-03-14");
    expect(
      filledDays(days, [
        entry({ day: "2026-03-12", note: "x" }),
        entry({ day: "2026-03-13", title: "only a title" }),
      ]),
    ).toBe(1);
  });
});
