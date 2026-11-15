import { describe, expect, it } from "vitest";
import { ago, dayRanges, likedLine, routeSummary, tripRange } from "./recap";

const stop = (name: string) => ({
  order: 1,
  name,
  note: null,
  lat: 0,
  lng: 0,
  days: [],
  photo_url: null,
});

describe("recap", () => {
  it("joins days into ranges", () => {
    expect(dayRanges([6, 1, 2])).toBe("Day 1–2, 6");
    expect(dayRanges([3])).toBe("Day 3");
    expect(dayRanges([4, 5, 6, 8])).toBe("Day 4–6, 8");
  });

  it("summarises the route", () => {
    const stops = ["Tbilisi", "Mtskheta", "Kazbegi", "Sighnaghi", "Telavi", "Kvareli"].map(stop);
    expect(routeSummary(stops, [0, 2, 0])).toBe("Tbilisi → Kazbegi → Tbilisi");
    expect(routeSummary(stops, [0, 1, 2, 3, 4, 5, 0])).toBe(
      "Tbilisi → Mtskheta → Kazbegi → Sighnaghi → … → Tbilisi",
    );
  });

  it("says who liked it", () => {
    expect(likedLine({ count: 0, liked_by_me: false, names: [] })).toBe("");
    expect(likedLine({ count: 1, liked_by_me: true, names: [] })).toBe("Liked by you");
    expect(likedLine({ count: 2, liked_by_me: false, names: ["Mei Ling", "Dima K."] })).toBe(
      "Liked by Mei Ling and Dima K.",
    );
    expect(likedLine({ count: 214, liked_by_me: false, names: ["Mei Ling", "Dima K."] })).toBe(
      "Liked by Mei Ling, Dima K. and 212 others",
    );
  });

  it("formats times and ranges", () => {
    const now = Date.parse("2026-09-25T12:00:00Z");
    expect(ago("2026-09-23T12:00:00Z", now)).toBe("2 days ago");
    expect(ago("2026-09-25T11:59:30Z", now)).toBe("just now");
    expect(tripRange("2026-09-12", "2026-09-21")).toBe("12 – 21 Sep 2026");
    expect(tripRange("2026-09-28", "2026-10-03")).toBe("28 Sep – 3 Oct 2026");
  });
});
