import { expect, test } from "@playwright/test";
import { traveller } from "./helpers";

test("an unknown address shows the 404 page with a way back", async ({ page }) => {
  const res = await page.goto("/does-not-exist");
  expect(res?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { level: 1, name: "This page took a wrong turn" }),
  ).toBeVisible();
  await expect(page.getByText("Error 404")).toBeVisible();
  await expect(page.getByRole("link", { name: "Go to my trips" })).toHaveAttribute(
    "href",
    "/trips",
  );
  await expect(page.getByRole("button", { name: "Go back" })).toBeVisible();
});

test("losing the connection shows the offline state, and the page returns with it", async ({
  browser,
}) => {
  const { page, context } = await traveller(browser, "Viktoria Ivanova", "offline");
  await page.goto("/trips");
  await expect(page.getByRole("heading", { level: 1, name: "My trips" })).toBeVisible();

  await context.setOffline(true);
  await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
  await expect(page.getByText("No connection")).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByRole("heading", { level: 1, name: "My trips" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "You're offline" })).toHaveCount(0);
});
