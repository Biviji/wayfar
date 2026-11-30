import type { ErrorEvent } from "@sentry/nextjs";
import { describe, expect, it } from "vitest";
import { keepBreadcrumb, scrubEvent, scrubText, scrubUrl } from "./monitoring";

describe("scrubUrl", () => {
  it("cuts tokens out of invite and reset links", () => {
    expect(scrubUrl("https://w.app/invite/abc123")).toBe("https://w.app/invite/[token]");
    expect(scrubUrl("/api/invites/abc/accept")).toBe("/api/invites/[token]/accept");
    expect(scrubUrl("/reset-password?token=s3cret&next=/trips")).toBe(
      "/reset-password?token=[filtered]&next=/trips",
    );
    expect(scrubUrl("/register?email=ann%40x.com")).toBe("/register?email=[filtered]");
  });
  it("leaves other addresses alone", () => {
    expect(scrubUrl("/trips/t1/plan?day=2")).toBe("/trips/t1/plan?day=2");
  });
});

describe("scrubEvent", () => {
  it("keeps the error and page, without anything about the traveller", () => {
    const event = {
      type: undefined,
      user: { ip_address: "1.2.3.4", email: "ann@example.com" },
      extra: { form: { passport: "P1234567" } },
      request: {
        url: "https://w.app/invite/tok",
        cookies: { wayfar_session: "s" },
        data: "{}",
        headers: { "User-Agent": "Firefox", Cookie: "wayfar_session=s" },
      },
      message: "for ann@example.com",
      exception: { values: [{ type: "Error", value: "no account bo+1@mail.co.uk" }] },
      breadcrumbs: [
        { category: "console", message: "ann@example.com" },
        { category: "ui.click", message: "button[aria-label=Ann]" },
        { category: "navigation", data: { from: "/", to: "/invite/tok" } },
        { category: "fetch", data: { url: "/api/invites/tok", method: "GET", body: "x" } },
      ],
    } as unknown as ErrorEvent;

    const out = scrubEvent(event);
    expect(out.user).toBeUndefined();
    expect(out.extra).toBeUndefined();
    expect(out.request).toEqual({
      url: "https://w.app/invite/[token]",
      headers: { "User-Agent": "Firefox" },
    });
    expect(out.message).toBe("for [email]");
    expect(out.exception?.values?.[0].value).toBe("no account [email]");
    expect(out.breadcrumbs).toEqual([
      { category: "navigation", data: { from: "/", to: "/invite/[token]" } },
      {
        category: "fetch",
        data: { url: "/api/invites/[token]", method: "GET", status_code: undefined },
      },
    ]);
    expect(JSON.stringify(out)).not.toMatch(/ann@|P1234567|wayfar_session|\/tok\b/);
  });

  it("drops console and click breadcrumbs", () => {
    expect(keepBreadcrumb({ category: "console", message: "x" })).toBeNull();
    expect(scrubText("hi ann@example.com")).toBe("hi [email]");
  });
});
