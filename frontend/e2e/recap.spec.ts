import { expect, test } from "@playwright/test";
import { traveller } from "./helpers";

const iso = (offset: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

test("someone's trip: the route, the published journal, likes, comments and a copy", async ({
  browser,
}) => {
  const lena = await traveller(browser, "Lena Weber", "lenarecap");
  const mei = await traveller(browser, "Mei Ling", "meirecap");
  const res = await lena.context.request.post("/api/trips", {
    data: {
      title: "Georgia wine route",
      destination: "GE",
      start_date: iso(-8),
      end_date: iso(-3),
      visibility: "public",
    },
  });
  const trip = (await res.json()) as { id: string };
  for (const [offset, title, lat, lng] of [
    [-8, "Narikala Fortress", 41.688, 44.809],
    [-6, "Sighnaghi walls", 41.619, 45.922],
  ] as const) {
    await lena.context.request.post(`/api/trips/${trip.id}/items`, {
      data: { day: iso(offset), title, lat, lng, category: "sightseeing" },
    });
  }
  await lena.context.request.put(`/api/trips/${trip.id}/journal/${iso(-8)}`, {
    data: { title: "Tbilisi", note: "Straight to the sulphur baths.", places: ["Abanotubani"] },
  });
  const url = `/u/${lena.handle}/trips/${trip.id}`;

  // before it's published, others see the route but not the journal
  await mei.page.goto(url);
  await expect(mei.page.getByRole("heading", { name: "Georgia wine route" })).toBeVisible();
  const places = mei.page.getByRole("region", { name: "Places visited" });
  await expect(places.getByText("Narikala Fortress")).toBeVisible();
  await expect(places.getByText("Sighnaghi walls")).toBeVisible();
  await expect(mei.page.getByText("hasn't published a journal")).toBeVisible();

  // the owner previews it from the Journal tab and publishes
  await lena.page.goto(`/trips/${trip.id}/journal`);
  await lena.page.getByRole("link", { name: "Preview recap" }).click();
  await expect(lena.page.getByText("Straight to the sulphur baths.")).toBeVisible();
  await lena.page.getByRole("button", { name: "Publish journal" }).click();
  await expect(lena.page.getByText("Your journal is published.")).toBeVisible();

  await mei.page.reload();
  await expect(mei.page.getByText("Straight to the sulphur baths.")).toBeVisible();
  await mei.page.getByRole("button", { name: /^Like this trip/ }).click();
  await expect(mei.page.getByText("Liked by you")).toBeVisible();
  await mei.page.getByLabel("Add a comment").fill("Was the car rental easy?");
  await mei.page.getByRole("button", { name: "Post" }).click();
  await expect(mei.page.locator("#comments").getByText("Was the car rental easy?")).toBeVisible();

  // copy: a draft of Mei's own, opened in the trip flow to choose dates
  await mei.page.getByRole("button", { name: "Copy this trip" }).click();
  await expect(mei.page).toHaveURL(/\/trips\/[0-9a-f-]{36}\/edit$/);
  await expect(mei.page.getByLabel("Trip name").filter({ visible: true })).toHaveValue(
    "Georgia wine route (copy)",
  );
});
