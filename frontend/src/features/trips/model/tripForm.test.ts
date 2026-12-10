import { describe, expect, it } from "vitest";
import { tripFormSchema } from "./tripForm";

const titleError = (title: string) => {
  const res = tripFormSchema.safeParse({
    destination: "JP",
    start: null,
    end: null,
    title,
    notes: "",
    visibility: "private",
    draft: true,
  });
  return res.success ? null : res.error.issues[0]?.message;
};

describe("trip name", () => {
  it.each([
    "Spring in Japan",
    "St. Moritz & Davos",
    "Washington D.C.",
    "St.Petersburg",
    "3.5 days",
    "Отпуск в Сочи",
  ])("accepts %j", (title) => expect(titleError(title)).toBeNull());

  it.each(["http://evil.example/x", "Go to www.evil.example", "evil.com", "Win at EVIL.COM/prize"])(
    "refuses a web address: %j",
    (title) => expect(titleError(title)).toBe("A trip name can't include a web address"),
  );
});
