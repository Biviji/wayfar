import { expect, test, type APIRequestContext, type Browser } from "@playwright/test";

const PASSWORD = "Travel2026!";
const run = Date.now();

/**
 * A finished account (verified email + travel profile), created through the API in its own
 * browser context so each traveller has their own session cookie.
 */
async function traveller(browser: Browser, name: string, username: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const email = `e2e-${username}-${run}@example.com`;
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
  const handle = `${username}${run % 100000}`;
  expect((await request.patch("/api/people/me", { data: { username: handle } })).ok()).toBe(true);
  return { context, page, email, handle, name };
}

test("travellers edit their profile, follow each other and manage followers", async ({
  browser,
}) => {
  const viktoria = await traveller(browser, "Viktoria Ivanova", "viktoria");
  const mei = await traveller(browser, "Mei Ling", "mei");

  // Viktoria edits her profile
  const v = viktoria.page;
  await v.goto("/u/me");
  await expect(v.getByRole("heading", { level: 1, name: "Viktoria Ivanova" })).toBeVisible();
  await expect(v.getByText(/never shown/)).toBeVisible();
  await v.getByRole("button", { name: "Edit profile" }).click();
  await v.getByLabel("Home town (optional)").fill("Kuala Lumpur, Malaysia");
  await v.getByLabel("Bio (optional)").fill("Plans every trip in a spreadsheet.");
  await v.getByRole("button", { name: "Save" }).click();
  await expect(v.getByText("Plans every trip in a spreadsheet.")).toBeVisible();
  await expect(v.getByText(`@${viktoria.handle} · Kuala Lumpur, Malaysia`)).toBeVisible();

  // a taken username is refused next to the field
  await v.getByRole("button", { name: "Edit profile" }).click();
  await v.getByLabel("Username").fill(mei.handle);
  await v.getByRole("button", { name: "Save" }).click();
  await expect(v.getByText("This username is taken")).toBeVisible();
  await v.getByRole("button", { name: "Cancel" }).click();

  // Mei finds Viktoria and follows her
  const m = mei.page;
  await m.goto(`/u/${viktoria.handle}`);
  await expect(m.getByRole("heading", { level: 1, name: "Viktoria Ivanova" })).toBeVisible();
  await expect(m.getByText(/never shown/)).toHaveCount(0); // not her own profile
  await m.getByRole("button", { name: "Follow", exact: true }).click();
  await expect(m.getByRole("button", { name: /Following Viktoria Ivanova/ })).toBeVisible();
  await expect(m.getByRole("link", { name: "1 Followers" })).toBeVisible();

  // Viktoria sees Mei under New followers and follows back from the list
  await v.reload();
  const side = v.getByRole("region", { name: "New followers" });
  await expect(side.getByRole("link", { name: "Mei Ling" })).toBeVisible();
  await v.getByRole("link", { name: "1 Followers" }).click();
  await expect(v).toHaveURL(/\/u\/me\/followers$/);
  const row = v.getByRole("listitem").filter({ hasText: "Mei Ling" });
  await row.getByRole("button", { name: "Follow back" }).click();
  await expect(row.getByRole("button", { name: /Following Mei Ling/ })).toBeVisible();

  // search, then remove Mei as a follower from the ··· menu
  await v.getByPlaceholder("Search followers").fill("zzz");
  await expect(v.getByText("No followers match “zzz”")).toBeVisible();
  await v.getByPlaceholder("Search followers").fill("");
  await row.getByRole("button", { name: "More options for Mei Ling" }).click();
  await v.getByRole("menuitem", { name: "Remove follower" }).click();
  await expect(v.getByText("No followers yet")).toBeVisible();

  await m.reload();
  await expect(m.getByRole("button", { name: "Follow back" })).toBeVisible();

  await viktoria.context.close();
  await mei.context.close();
});

test("another account logging in elsewhere never shows the previous account's data", async ({
  browser,
}) => {
  const ann = await traveller(browser, "Ann Lee", "ann");
  const ben = await traveller(browser, "Ben Carter", "ben");
  await ben.context.close();

  // Ann has her profile open in one tab…
  const first = ann.page;
  await first.goto("/u/me");
  await expect(first.getByRole("heading", { level: 1, name: "Ann Lee" })).toBeVisible();

  // …and in a second tab of the same browser, logs out and Ben logs in
  const second = await ann.context.newPage();
  expect((await ann.context.request.post("/api/auth/logout")).status()).toBe(204);
  await second.goto("/login");
  await second.getByLabel("Email").fill(ben.email);
  await second.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await second.getByRole("button", { name: "Log in" }).click();
  await expect(second).not.toHaveURL(/\/login/);

  // the first tab drops Ann's cached profile and shows Ben's, without a reload
  await expect(first.getByRole("heading", { level: 1, name: "Ben Carter" })).toBeVisible();
  await expect(first.getByText("Ann Lee")).toHaveCount(0);

  await ann.context.close();
});
