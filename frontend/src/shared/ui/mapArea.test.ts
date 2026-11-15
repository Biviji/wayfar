import { describe, expect, it } from "vitest";
import { nearArea } from "./MapView";

describe("nearArea", () => {
  const vincent = { lat: 13, lng: -61.3, bbox: [-61.66, 12.4, -60.9, 13.58] as const };
  const france = { lat: 46.6, lng: 1.9, bbox: null };

  it("keeps pins in or just outside the country's box", () => {
    expect(nearArea({ lat: 13.16, lng: -61.22 }, vincent)).toBe(true);
    expect(nearArea({ lat: 13.1, lng: -59.6 }, vincent)).toBe(true); // Barbados, next door
    expect(nearArea({ lat: 35, lng: 135.78 }, vincent)).toBe(false); // Kyoto
  });

  it("uses the distance from the centre when there is no box", () => {
    expect(nearArea({ lat: 48.86, lng: 2.35 }, france)).toBe(true);
    expect(nearArea({ lat: 35, lng: 135.78 }, france)).toBe(false);
  });
});
