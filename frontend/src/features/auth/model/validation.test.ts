import { describe, expect, it } from "vitest";
import {
  codeSchema,
  loginSchema,
  MESSAGES,
  passwordChecklist,
  passwordStrength,
  registerSchema,
  resetSchema,
} from "./validation";

const valid = {
  name: "Viktoria Ivanova",
  email: "viktoria@example.com",
  password: "travel2026",
  acceptTerms: true,
  marketing: false,
};

function errorsOf(result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) {
  return Object.fromEntries(
    (result.error?.issues ?? []).map((i) => [String(i.path[0]), i.message]),
  );
}

describe("registerSchema", () => {
  it("accepts a valid sign-up and normalises email and name", () => {
    const r = registerSchema.safeParse({
      ...valid,
      email: "  Viktoria@Example.COM ",
      name: " Viktoria   Ivanova ",
    });
    expect(r.success).toBe(true);
    expect(r.data?.email).toBe("viktoria@example.com");
    expect(r.data?.name).toBe("Viktoria Ivanova");
  });

  it.each([
    ["name", "", MESSAGES.name],
    ["name", " V ", MESSAGES.name],
    ["name", "1234", MESSAGES.nameLetters],
    ["name", "x".repeat(101), MESSAGES.nameTooLong],
    ["name", "<script>alert(1)</script>", MESSAGES.nameChars],
    ["name", "Viktoria 2", MESSAGES.nameChars],
    ["email", "", MESSAGES.email],
    ["email", "viktoria@", MESSAGES.email],
    ["email", "viktoria@example", MESSAGES.email],
    ["email", "vik toria@example.com", MESSAGES.email],
    ["password", "short1", MESSAGES.password],
    ["password", "longbutnonumber", MESSAGES.password],
    ["password", "1".repeat(129), MESSAGES.passwordTooLong],
    ["acceptTerms", false, MESSAGES.terms],
  ])("rejects %s = %j", (field, value, message) => {
    const r = registerSchema.safeParse({ ...valid, [field]: value });
    expect(r.success).toBe(false);
    expect(errorsOf(r)[field]).toBe(message);
  });

  it.each(["Anne-Marie O'Neil", "José Álvarez", "Мария Иванова", "अर्जुन मेहता", "J. R. Smith"])(
    "accepts the real name %s",
    (name) => {
      expect(registerSchema.safeParse({ ...valid, name }).success).toBe(true);
    },
  );

  it("reports every problem at once", () => {
    const r = registerSchema.safeParse({
      name: "Viktoria",
      email: "viktoria@",
      password: "weak",
      acceptTerms: false,
      marketing: false,
    });
    expect(Object.keys(errorsOf(r)).sort()).toEqual(["acceptTerms", "email", "password"]);
  });
});

describe("loginSchema", () => {
  it("needs a valid email and a password", () => {
    const r = loginSchema.safeParse({ email: "viktoria@", password: "", remember: false });
    expect(errorsOf(r)).toEqual({ email: MESSAGES.email, password: MESSAGES.passwordRequired });
  });
});

describe("codeSchema", () => {
  it.each(["", "12345", "1234567", "abcdef", "12 34 5"])("rejects %j", (code) => {
    expect(errorsOf(codeSchema.safeParse({ code })).code).toBe(MESSAGES.code);
  });
  it("accepts 6 digits, ignoring spaces", () => {
    expect(codeSchema.parse({ code: "123 456" }).code).toBe("123456");
  });
});

describe("resetSchema", () => {
  it("needs matching passwords", () => {
    expect(
      errorsOf(resetSchema.safeParse({ password: "travel2026", confirm: "travel2027" })),
    ).toEqual({
      confirm: MESSAGES.confirmMismatch,
    });
    expect(errorsOf(resetSchema.safeParse({ password: "travel2026", confirm: "" }))).toEqual({
      confirm: MESSAGES.confirmRequired,
    });
    expect(resetSchema.safeParse({ password: "travel2026", confirm: "travel2026" }).success).toBe(
      true,
    );
  });
});

describe("passwordStrength", () => {
  it.each([
    ["", null],
    ["wayfar", "Too weak"],
    ["travel2026", "Fair"],
    ["Travel2026", "Good"],
    ["travel2026long", "Good"],
    ["Travel-2026-long", "Strong"],
  ])("%j → %s", (pw, label) => {
    expect(passwordStrength(pw)?.label ?? null).toBe(label);
  });
});

describe("passwordChecklist", () => {
  it("ticks each rule as it is met", () => {
    expect(passwordChecklist("abc", "").map((c) => c.met)).toEqual([false, false, false]);
    expect(passwordChecklist("abcdefg1", "abcdefg1").map((c) => c.met)).toEqual([true, true, true]);
  });
});
