import { expect, test } from "@playwright/test";

/** The landing page knows who is looking at it: a guest, someone mid sign-up, or a traveller. */
test("the landing page continues a sign-up instead of starting a new one", async ({ page }) => {
  const email = `landing-${Date.now()}@example.com`;
  const header = page.getByRole("banner");

  await page.goto("/");
  await expect(header.getByRole("link", { name: "Get started" })).toBeVisible();
  await expect(header.getByRole("link", { name: "Log in" })).toBeVisible();

  const req = page.context().request;
  const data = { name: "Viktoria Ivanova", email, password: "Travel2026!", accept_terms: true };
  expect((await req.post("/api/auth/register", { data })).status()).toBe(201);

  // waiting for the code
  await page.goto("/");
  await expect(header.getByRole("link", { name: "Get started" })).toHaveCount(0);
  await header.getByRole("link", { name: "Finish setup" }).click();
  await expect(page).toHaveURL(/\/verify-email$/);
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();

  // confirmed, no travel profile yet
  const mails = (await (await req.get("/api/dev/mail")).json()) as { to: string; body: string }[];
  const code = mails.find((m) => m.to === email)!.body.match(/\b\d{6}\b/)![0];
  expect((await req.post("/api/auth/verify-email", { data: { code } })).status()).toBe(200);
  await page.goto("/");
  await header.getByRole("link", { name: "Finish setup" }).click();
  await expect(page).toHaveURL(/\/register\/travel-profile$/);
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/");
  await header.getByRole("link", { name: "Get started" }).click();

  // signing up again with the same details continues at the same step
  await page.getByLabel("Full name").fill(data.name);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(data.password);
  await page.getByText("I agree to the").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/register\/travel-profile$/);

  // set up: straight to the trips; logging out here keeps you on the page
  await req.post("/api/auth/login", { data: { email, password: data.password } });
  await req.put("/api/profile/travel", {
    data: { citizenships: ["DE"], passport_expiry: `${new Date().getFullYear() + 5}-06-15` },
  });
  await page.goto("/");
  await expect(header.getByRole("link", { name: "My trips" })).toHaveAttribute("href", "/trips");
  await header.getByRole("button", { name: "Log out" }).click();
  await expect(header.getByRole("link", { name: "Get started" })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});
