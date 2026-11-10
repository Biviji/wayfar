import { describe, expect, it } from "vitest";
import { addDays, daysInclusive, formatDay, monthGrid } from "./dates";

describe("dates", () => {
  it("counts days inclusively", () => {
    expect(daysInclusive("2026-03-12", "2026-03-26")).toBe(15);
    expect(daysInclusive("2026-03-12", "2026-03-12")).toBe(1);
  });

  it("adds days across month and DST boundaries", () => {
    expect(addDays("2026-03-28", 4)).toBe("2026-04-01");
    expect(addDays("2026-10-24", 3)).toBe("2026-10-27");
  });

  it("formats days", () => {
    expect(formatDay("2026-03-12")).toBe("Thu, 12 Mar 2026");
  });

  it("builds a Monday-first month grid", () => {
    const march = monthGrid(2026, 2);
    expect(march[0]).toEqual([null, null, null, null, null, null, "2026-03-01"]);
    expect(march.at(-1)).toEqual(["2026-03-30", "2026-03-31", null, null, null, null, null]);
  });
});
