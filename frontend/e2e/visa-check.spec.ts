import { expect, test } from "@playwright/test";

test("guests can check visa rules without an account", async ({ page }) => {
  await page.goto("/visa-check");
  await expect(page).toHaveURL(/\/visa-check$/);
  await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();

  // a popular destination without a passport asks for the passport
  await page.getByRole("button", { name: /Japan/ }).click();
  await expect(page.getByText("Choose the country that issued your passport")).toBeVisible();

  await page.getByRole("button", { name: "Your passport (citizenship)", exact: true }).click();
  const search = page.getByRole("combobox", { name: "Search a country" });
  await expect(search).toBeFocused();
  await search.fill("Russia");
  await search.press("Enter");
  await page.getByRole("button", { name: "Check requirements", exact: true }).click();

  await expect(page).toHaveURL(/from=RU&to=JP/);
  await expect(page.getByRole("heading", { level: 1, name: "Japan" })).toBeVisible();
  await expect(
    page.getByText(/Official source · Checked|Confirm with the embassy/).first(),
  ).toBeVisible();
  await expect(page.getByText(/Final entry decisions are made by border officials/)).toBeVisible();
});

test("unconfirmed rules are never shown as certain", async ({ page }) => {
  await page.goto("/visa-check?from=RU&to=TR&days=15");
  await expect(page.getByText("Not confirmed · Visa-free")).toBeVisible();
  await expect(page.getByText("Unconfirmed · Confirm with the embassy")).toBeVisible();
  await expect(page.getByText("Your 15-day trip:")).toBeVisible();
});

test("choosing a destination shows its result straight away", async ({ page }) => {
  await page.goto("/visa-check?from=RU");
  await page.getByRole("button", { name: "Destination", exact: true }).click();
  await page
    .getByRole("option", { name: /^Georgia/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Select Georgia" }).click();
  await expect(page).toHaveURL(/from=RU&to=GE/);
  await expect(page.getByRole("heading", { level: 1, name: "Georgia" })).toBeVisible();
});
