import { expect, test } from "@playwright/test";
import { traveller } from "./helpers";

/** A date `offset` days from today (local), as YYYY-MM-DD. */
const iso = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

test("keep a journal: write yesterday, see today open and the days ahead locked", async ({
  browser,
}) => {
  const me = await traveller(browser, "Day Writer", "daywriter");
  const page = me.page;
  const res = await me.context.request.post("/api/trips", {
    data: { title: "Kyoto days", destination: "JP", start_date: iso(-1), end_date: iso(5) },
  });
  expect(res.status()).toBe(201);
  const trip = (await res.json()) as { id: string };
  await me.context.request.post(`/api/trips/${trip.id}/items`, {
    data: { day: iso(-1), title: "Fushimi Inari", category: "sightseeing" },
  });

  await page.goto(`/trips/${trip.id}/journal`);
  await expect(page.getByText("Only you can see the journal until you publish it.")).toBeVisible();
  const days = page.locator("ol > li");
  await expect(days.filter({ hasText: "Today" })).toHaveCount(1);
  await expect(page.getByText(`Opens on`).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Show all 7 days" })).toBeVisible();

  // yesterday: a note and a place from the plan
  await days.first().getByRole("button", { name: "Write a note" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill("Ten thousand gates");
  await dialog.getByLabel("Note").fill("Up the mountain before the crowds.");
  await dialog.getByRole("button", { name: "+ Fushimi Inari" }).click();
  await dialog.getByRole("button", { name: "Save day" }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByRole("heading", { name: /Ten thousand gates/ })).toBeVisible();
  await expect(page.getByText("Up the mountain before the crowds.")).toBeVisible();
  await expect(days.first().getByRole("button", { name: "Edit" })).toBeVisible();
});
