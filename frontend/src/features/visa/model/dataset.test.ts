import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { formatDatasetDate, visaDataset } from "./dataset";

describe("visaDataset", () => {
  it("matches data/wayfar-visa.json", () => {
    const file = resolve(__dirname, "../../../../../data/wayfar-visa.json");
    const data = JSON.parse(readFileSync(file, "utf-8")) as {
      generated: string;
      rules: Record<string, unknown>;
    };
    expect(visaDataset.generated).toBe(data.generated);
    expect(visaDataset.passportCount).toBe(Object.keys(data.rules).length);
  });

  it("formats the date for display", () => {
    expect(formatDatasetDate("2026-11-07")).toBe("7 Nov 2026");
  });
});
