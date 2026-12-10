import { describe, expect, it } from "vitest";
import { safeNext } from "./routing";

describe("safeNext", () => {
  it.each([
    "/trips",
    "/trips/new",
    "/trips/8b1c/plan?day=2026-12-10",
    "/search?q=new%20york",
    "/visa-check?from=DE&to=US#sources",
    "/u/sofia.marin",
  ])("keeps %j", (path) => {
    expect(safeNext(path)).toBe(path);
  });

  it.each([
    null,
    undefined,
    "",
    "trips",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    "/\r/evil.example",
    "\t//evil.example",
    "/.//evil.example",
    "/trips/..//evil.example",
    "/%2e//evil.example",
    "/%2E%2e/evil.example",
    "/trips\\..\\evil",
  ])("refuses %j", (path) => {
    expect(safeNext(path)).toBeNull();
  });

  it("never resolves to another site", () => {
    const site = "https://wayfar.test";
    for (const gap of ["", "\t", "\n", "\r", " ", ".", "..", "%2e", "\\", "/", "\0"]) {
      const next = safeNext(`/${gap}/evil.example`);
      if (next === null) continue;
      const url = new URL(next, site);
      expect(url.origin).toBe(site);
      expect(url.pathname.startsWith("//")).toBe(false);
    }
  });
});
