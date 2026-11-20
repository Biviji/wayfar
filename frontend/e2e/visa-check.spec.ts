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
  // no Check button: with both countries chosen the result opens straight away
  await search.press("Enter");

  await expect(page).toHaveURL(/from=RU&to=JP/);
  await expect(page.getByRole("heading", { level: 1, name: "Japan" })).toBeVisible();
  await expect(
    page.getByText(/Official source · Checked|Confirm with the embassy/).first(),
  ).toBeVisible();
  await expect(page.getByText(/Final entry decisions are made by border officials/)).toBeVisible();
});

test("unconfirmed rules are never shown as certain", async ({ page }) => {
  await page.goto("/visa-check?from=RU&to=TV&days=15");
  await expect(page.getByText("Not confirmed · Visa on arrival")).toBeVisible();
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
  await expect(page).toHaveURL(/from=RU&to=GE/);
  await expect(page.getByRole("heading", { level: 1, name: "Georgia" })).toBeVisible();
});

test("going back returns to the list with the passport and filters you chose", async ({ page }) => {
  await page.goto("/visa-check?from=RU");
  await page.getByRole("button", { name: "Your passport (citizenship)", exact: true }).click();
  const search = page.getByRole("combobox", { name: "Search a country" });
  await search.fill("Somalia");
  await search.press("Enter");
  await expect(page).toHaveURL(/from=SO$/);

  await page.getByRole("button", { name: /^Visa required/ }).click();
  await page.getByRole("switch", { name: "Official only" }).click();
  await expect(page).toHaveURL(/from=SO&type=visa-required&official=1$/);

  const list = page.getByRole("region", { name: "Visa required" });
  await list.getByRole("link").first().click();
  await expect(page).toHaveURL(/from=SO&to=/);

  // the page's own arrow…
  await page.getByRole("main").getByRole("link", { name: "Visa check", exact: true }).click();
  await expect(page).toHaveURL(/from=SO&type=visa-required&official=1$/);
  await expect(page.getByRole("button", { name: /^Visa required/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("switch", { name: "Official only" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(page.getByText(/for your passport from Somalia/)).toBeVisible();

  // …and the browser's Back button
  await list.getByRole("link").first().click();
  await expect(page).toHaveURL(/from=SO&to=/);
  await page.goBack();
  await expect(page).toHaveURL(/from=SO&type=visa-required&official=1$/);
  await expect(page.getByText(/for your passport from Somalia/)).toBeVisible();
});
