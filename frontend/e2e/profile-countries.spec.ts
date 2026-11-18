import { expect, test } from "@playwright/test";
import { traveller } from "./helpers";

test("a country on the Countries tab opens the trips there", async ({ browser }) => {
  const t = await traveller(browser, "Country Trips", "countrytrips");
  for (const [d, start, end] of [
    ["JP", "2027-01-10", "2027-01-15"],
    ["JP", "2027-03-01", "2027-03-05"],
    ["TR", "2027-04-01", "2027-04-05"],
  ]) {
    await t.context.request.post("/api/trips", {
      data: {
        title: `${d} trip`,
        destination: d,
        start_date: start,
        end_date: end,
        visibility: "public",
      },
    });
  }
  await t.page.goto("/u/me?tab=countries");
  await t.page.getByRole("link", { name: /^Japan:/ }).click();
  await expect(t.page).toHaveURL(/\?country=JP$/);
  await expect(t.page.getByText("Trips to Japan · 2")).toBeVisible();
  await expect(t.page.getByRole("link", { name: /JP trip/ })).toHaveCount(2);
  await expect(t.page.getByRole("link", { name: /TR trip/ })).toHaveCount(0);
  await t.page.getByRole("link", { name: "Show all trips" }).click();
  await expect(t.page.getByRole("link", { name: /TR trip/ })).toHaveCount(1);
  await t.context.close();
});
