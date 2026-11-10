import { describe, expect, it } from "vitest";
import { formatDate, formatStay, statusPill } from "./status";

describe("statusPill", () => {
  it.each([
    ["visa_free", 60, "Visa-free · 60 days", "success"],
    ["visa_free", 365, "Visa-free · 1 year", "success"],
    ["visa_on_arrival", 30, "Visa on arrival · 30 days", "info"],
    ["evisa", null, "e-Visa", "violet"],
    ["visa_required", 90, "Visa required", "danger"],
    ["own_country", null, "Your country", "success"],
    [null, null, "No visa data", "neutral"],
  ] as const)("%s %s → %s", (status, days, text, tone) => {
    expect(statusPill(status, days)).toEqual({ text, tone });
  });
});

describe("formatStay / formatDate", () => {
  it("formats stays and dates", () => {
    expect(formatStay(1)).toBe("1 day");
    expect(formatStay(730)).toBe("2 years");
    expect(formatDate("2026-11-07")).toBe("7 Nov 2026");
  });
});
