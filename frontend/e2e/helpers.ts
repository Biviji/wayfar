import { expect, type APIRequestContext, type Browser } from "@playwright/test";

export const PASSWORD = "Travel2026!";
const run = Date.now();
// tests run one after another in one process: two tests may use the same name, so each account
// also gets its own number
let made = 0;

/**
 * A finished account (verified email + travel profile), created through the API in its own
 * browser context so each traveller has their own session cookie.
 */
export async function traveller(browser: Browser, name: string, username: string) {
  const context = await browser.newContext();
  // answer the cookie banner up front so it never covers buttons near the bottom
  await context.addInitScript(() => {
    localStorage.setItem(
      "wf_consent",
      JSON.stringify({ necessary: true, preferences: false, analytics: false, version: 1 }),
    );
  });
  const page = await context.newPage();
  made += 1;
  const email = `e2e-${username}-${run}-${made}@example.com`;
  const request: APIRequestContext = context.request;

  expect(
    (
      await request.post("/api/auth/register", {
        data: { name, email, password: PASSWORD, accept_terms: true },
      })
    ).status(),
  ).toBe(201);
  let code = "";
  await expect
    .poll(async () => {
      const mails = (await (await request.get("/api/dev/mail")).json()) as {
        to: string;
        body: string;
      }[];
      code = mails.find((m) => m.to === email)?.body.match(/\b(\d{6})\b/)?.[1] ?? "";
      return code;
    })
    .not.toBe("");
  expect((await request.post("/api/auth/verify-email", { data: { code } })).ok()).toBe(true);
  const expiry = `${new Date().getFullYear() + 5}-01-01`;
  expect(
    (
      await request.put("/api/profile/travel", {
        data: { citizenships: ["RU"], passport_expiry: expiry },
      })
    ).ok(),
  ).toBe(true);
  const handle = `${username}${run % 100000}${made}`;
  expect((await request.patch("/api/people/me", { data: { username: handle } })).ok()).toBe(true);
  return { context, page, email, handle, name };
}
