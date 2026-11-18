import { describe, expect, it } from "vitest";
import type { Schemas } from "@/shared/api/client";
import { resultChips, resultHeadline, resultSummary, tripLine } from "./result";

const rule = (over: Partial<Schemas["VisaRuleOut"]> = {}): Schemas["VisaRuleOut"] => ({
  status: "visa_free",
  verified: true,
  max_stay_days: 60,
  stay_rule: null,
  conditions: [],
  exceptions: [],
  authorization: null,
  forms: [],
  notes: null,
  source: { name: "Official", url: "https://example.org" },
  last_checked: "2026-11-07",
  next_check_due: null,
  ...over,
});

describe("result wording", () => {
  it("states the stay limit only when known", () => {
    expect(resultHeadline(rule())).toBe("Up to 60 days, no visa needed");
    expect(resultHeadline(rule({ max_stay_days: null }))).toBe("No visa needed");
    expect(resultHeadline(rule({ status: "visa_required" }))).toBe(
      "You need a visa before you travel",
    );
  });

  it("names both countries in the summary", () => {
    expect(resultSummary(rule(), "Russia", "Turkey")).toBe(
      "With a passport from Russia you can visit Turkey without a visa for up to 60 days.",
    );
  });

  it("prefers the official stay rule for chips and adds fees", () => {
    expect(resultChips(rule({ stay_rule: "90 days in any 180-day period" }))).toEqual([
      "90 days in any 180-day period",
    ]);
    expect(
      resultChips(
        rule({
          status: "evisa",
          authorization: { name: "e-Visa", fee: "$25", documents: [], steps: [] },
        }),
      ),
    ).toEqual(["Up to 60 days", "Fee: $25"]);
    expect(resultChips(rule({ status: "visa_required", max_stay_days: 90 }))).toEqual([]);
  });
});

describe("tripLine", () => {
  it("is empty without a length of stay", () => {
    expect(tripLine(rule(), { days: null, fit: "unknown" })).toBeNull();
  });
  it("says whether the trip fits", () => {
    expect(tripLine(rule(), { days: 15, fit: "fits" })).toEqual({
      tone: "ok",
      lead: "Your 15-day trip:",
      text: " fits within the 60-day limit. No visa needed.",
    });
    expect(tripLine(rule(), { days: 75, fit: "too_long" })?.tone).toBe("bad");
    expect(tripLine(null, { days: 5, fit: "unknown" })?.text).toContain("Confirm with the embassy");
  });
});
