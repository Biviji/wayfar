import { describe, expect, it } from "vitest";
import { parseSearch, searchHref, visaSearchSchema } from "./search";

const empty = { depart: null, returnDate: null, travellers: 1 };

describe("visa search URL", () => {
  it("reads valid params and drops broken ones", () => {
    const p = new URLSearchParams("from=ru&to=TR&days=15");
    expect(parseSearch(p)).toEqual({ passport: "RU", destination: "TR", days: 15, ...empty });
    const bad = new URLSearchParams(
      "from=RUS&to=<x>&days=999&depart=2026-02-30&return=x&travellers=40",
    );
    expect(parseSearch(bad)).toEqual({ passport: null, destination: null, days: null, ...empty });
  });

  it("takes the length of stay from the dates", () => {
    const p = new URLSearchParams(
      "from=RU&to=TR&depart=2026-12-01&return=2026-12-15&travellers=3&days=90",
    );
    expect(parseSearch(p)).toMatchObject({
      depart: "2026-12-01",
      returnDate: "2026-12-15",
      travellers: 3,
      days: 15,
    });
    // a return before the departure is dropped
    const flipped = new URLSearchParams("depart=2026-12-15&return=2026-12-01");
    expect(parseSearch(flipped)).toMatchObject({ depart: "2026-12-15", returnDate: null });
  });

  it("builds the URL back", () => {
    expect(searchHref({ passport: "RU", destination: "TR", days: 15 })).toBe(
      "/visa-check?from=RU&to=TR&days=15",
    );
    expect(
      searchHref({
        passport: "RU",
        destination: "TR",
        depart: "2026-12-01",
        returnDate: "2026-12-15",
        days: 15,
        travellers: 2,
      }),
    ).toBe("/visa-check?from=RU&to=TR&depart=2026-12-01&return=2026-12-15&travellers=2");
    expect(searchHref({ passport: "RU", travellers: 1 })).toBe("/visa-check?from=RU");
    expect(searchHref({})).toBe("/visa-check");
  });

  it("asks for both countries", () => {
    const r = visaSearchSchema.safeParse({ passport: "", destination: "", days: null, ...empty });
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.message)).toEqual([
      "Choose the country that issued your passport",
      "Choose where you're going",
    ]);
  });

  it("counts the stay from the dates", () => {
    const r = visaSearchSchema.parse({
      passport: "RU",
      destination: "TR",
      depart: "2026-12-01",
      returnDate: "2026-12-10",
      travellers: 1,
      days: 90,
    });
    expect(r.days).toBe(10);
  });
});
