import { describe, expect, it } from "vitest";
import { parseSearch, searchHref, visaSearchSchema } from "./search";

describe("visa search URL", () => {
  it("reads valid params and drops broken ones", () => {
    const p = new URLSearchParams("from=ru&to=TR&days=15");
    expect(parseSearch(p)).toEqual({ passport: "RU", destination: "TR", days: 15 });
    const bad = new URLSearchParams("from=RUS&to=<x>&days=999");
    expect(parseSearch(bad)).toEqual({ passport: null, destination: null, days: null });
  });

  it("builds the URL back", () => {
    expect(searchHref({ passport: "RU", destination: "TR", days: 15 })).toBe(
      "/visa-check?from=RU&to=TR&days=15",
    );
    expect(searchHref({ passport: "RU" })).toBe("/visa-check?from=RU");
    expect(searchHref({})).toBe("/visa-check");
  });

  it("asks for both countries", () => {
    const r = visaSearchSchema.safeParse({ passport: "", destination: "", days: null });
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.message)).toEqual([
      "Choose the country that issued your passport",
      "Choose where you're going",
    ]);
  });
});
