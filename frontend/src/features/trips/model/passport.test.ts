import { describe, expect, it } from "vitest";
import { addMonths, passportFit } from "./format";

describe("passportFit", () => {
  it("adds months, keeping the day or the month's last day", () => {
    expect(addMonths("2026-03-15", 6)).toBe("2026-09-15");
    expect(addMonths("2026-08-31", 6)).toBe("2027-02-28");
    expect(addMonths("2026-12-01", 1)).toBe("2027-01-01");
  });

  it("runs out during the trip", () => {
    expect(passportFit("2026-03-20", "2026-03-26")).toBe("expires");
  });

  it("valid, but less than 6 months after the trip", () => {
    expect(passportFit("2026-03-26", "2026-03-26")).toBe("short");
    expect(passportFit("2026-09-25", "2026-03-26")).toBe("short");
  });

  it("6 months or more after the trip", () => {
    expect(passportFit("2026-09-26", "2026-03-26")).toBe("ok");
    expect(passportFit("2030-01-01", "2026-03-26")).toBe("ok");
  });
});
