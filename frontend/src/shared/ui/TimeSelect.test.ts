import { describe, expect, it } from "vitest";
import { parseTime } from "./TimeSelect";

describe("parseTime", () => {
  it.each([
    ["14:30", "14:30"],
    ["9:05", "09:05"],
    ["09.30", "09:30"],
    ["930", "09:30"],
    ["1745", "17:45"],
    ["9", "09:00"],
    ["23", "23:00"],
  ])("reads %s as %s", (text, time) => expect(parseTime(text)).toBe(time));

  it.each(["24:00", "12:60", "abc", "", "12345"])("rejects %s", (text) =>
    expect(parseTime(text)).toBeNull(),
  );
});
