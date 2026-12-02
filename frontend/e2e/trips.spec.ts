import { expect, test } from "@playwright/test";
import { traveller } from "./helpers";

test("plan a trip, see it in My trips, edit it and delete it", async ({ browser }) => {
  const me = await traveller(browser, "Trip Planner", "planner");
  const page = me.page;

  await page.goto("/trips");
  await expect(page.getByRole("heading", { name: "No trips yet" })).toBeVisible();
  await page.getByRole("link", { name: "Plan your first trip" }).click();
  await expect(page).toHaveURL(/\/trips\/new$/);

  // validation: destination and dates are needed
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByText("Choose where you're going")).toBeVisible();
  await expect(page.getByText("Choose your travel dates")).toBeVisible();

  // a draft only needs a destination
  await page.getByLabel("Destination *").click();
  const search = page.getByRole("combobox", { name: "Search a country" });
  await search.fill("Georgia");
  await search.press("Enter");
  await page.getByRole("button", { name: "Save as draft" }).click();
  await expect(page).toHaveURL(/\/trips\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Georgia trip" })).toBeVisible();
  // the full entry rule: for this traveller's own passport, never shown as certain if
  // unverified, and always with the border-officials line
  await page.goto(`${page.url()}/entry-requirements`);
  await expect(page.getByText(/Final entry decisions are made by border officials/)).toBeVisible();
  await expect(page.getByText(/For your passport \(RU\) entering Georgia/)).toBeVisible();
  await page.getByRole("link", { name: "Georgia trip" }).click();

  // edit: rename and make public
  await page.getByRole("link", { name: "Edit trip" }).click();
  await page.getByLabel("Trip name").filter({ visible: true }).fill("Tbilisi & Kazbegi");
  // visited pages stay mounted but hidden (Next's cacheComponents), so pick the visible form
  await page.locator("label:visible").filter({ hasText: "Anyone on Wayfar" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL(/\/trips\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Tbilisi & Kazbegi" })).toBeVisible();

  await page.getByRole("link", { name: "My trips", exact: true }).click();
  await page.getByRole("tab", { name: /Drafts/ }).click();
  await expect(page.getByRole("link", { name: "Tbilisi & Kazbegi" })).toBeVisible();

  // delete
  await page.getByRole("link", { name: "Tbilisi & Kazbegi" }).click();
  await page.getByRole("button", { name: "Trip settings" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete trip" }).click();
  await expect(page).toHaveURL(/\/trips$/);
  await expect(page.getByRole("heading", { name: "No trips yet" })).toBeVisible();
  await me.context.close();
});

test("one traveller's trips and saved list never show for another", async ({ browser }) => {
  const ann = await traveller(browser, "Ann Lee", "annt");
  const ben = await traveller(browser, "Ben Carter", "bent");
  await ann.context.request.post("/api/trips", {
    data: { title: "Ann's secret trip", destination: "JP" },
  });
  await ann.context.request.put("/api/saved/destinations/JP");

  await ben.page.goto("/trips");
  await expect(ben.page.getByRole("heading", { name: "No trips yet" })).toBeVisible();
  await ben.page.goto("/saved");
  await expect(ben.page.getByRole("heading", { name: "Nothing saved yet" })).toBeVisible();
  await expect(ben.page.getByText("Ann's secret trip")).toHaveCount(0);

  await ann.context.close();
  await ben.context.close();
});
