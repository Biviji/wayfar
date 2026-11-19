import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { traveller } from "./helpers";

const iso = (offset: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

const photo = fs.readFileSync(path.join(__dirname, "../public/images/countries/japan.jpg"));

test("the logo opens the feed: journal days of the travellers you follow", async ({ browser }) => {
  const lena = await traveller(browser, "Lena Weber", "lenafeed");
  const mei = await traveller(browser, "Mei Ling", "meifeed");

  // nothing yet: a way to find people
  await mei.page.goto("/trips");
  await mei.page.getByRole("link", { name: "Wayfar home" }).click();
  await expect(mei.page).toHaveURL(/\/feed$/);
  await expect(mei.page.getByRole("heading", { level: 1, name: "Feed" })).toBeVisible();
  await expect(mei.page.getByText("Nothing here yet")).toBeVisible();

  // Lena's public trip, with a journal day (a note and two photos), published
  const res = await lena.context.request.post("/api/trips", {
    data: {
      title: "Kyoto in autumn",
      destination: "JP",
      start_date: iso(-6),
      end_date: iso(-2),
      visibility: "public",
    },
  });
  const trip = (await res.json()) as { id: string };
  await lena.context.request.put(`/api/trips/${trip.id}/journal/${iso(-5)}`, {
    data: {
      title: "Fushimi Inari",
      note: "Up the gates before sunrise.",
      places: ["Fushimi Inari"],
    },
  });
  for (const name of ["a.jpg", "b.jpg"]) {
    const up = await lena.context.request.post(`/api/trips/${trip.id}/journal/${iso(-5)}/photos`, {
      multipart: { file: { name, mimeType: "image/jpeg", buffer: photo } },
    });
    expect(up.status()).toBe(201);
  }
  await lena.context.request.put(`/api/trips/${trip.id}/recap`);

  // Mei follows Lena: the journal day and the trip show, newest first
  await mei.context.request.put(`/api/people/${lena.handle}/follow`);
  await mei.page.reload();
  const items = mei.page.getByRole("list", { name: "Latest from travellers you follow" });
  const day = items.getByRole("article").first();
  await expect(day).toContainText("Lena Weber added 2 photos to Day 2 of Kyoto in autumn");
  await expect(day.getByRole("heading", { name: "Fushimi Inari" })).toBeVisible();
  await expect(day.getByText("Up the gates before sunrise.")).toBeVisible();
  await expect(day.getByRole("button", { name: /Open photo/ })).toHaveCount(2);
  await expect(items.getByRole("article").nth(1)).toContainText("Lena Weber finished a trip");

  // a photo opens large; a like counts on the card
  await day.getByRole("button", { name: "Open photo 1 of 2" }).click();
  await expect(mei.page.getByRole("dialog", { name: "Photos" })).toBeVisible();
  await mei.page.keyboard.press("Escape");
  await day.getByRole("button", { name: "Like Kyoto in autumn" }).click();
  await expect(day.getByRole("button", { name: "Unlike Kyoto in autumn" })).toContainText("1");
  if (process.env.SHOT) await mei.page.screenshot({ path: process.env.SHOT, fullPage: true });

  // "View trip" opens the recap
  await day.getByRole("link", { name: "View trip" }).click();
  await expect(mei.page.getByRole("heading", { name: "Kyoto in autumn" })).toBeVisible();

  await lena.context.close();
  await mei.context.close();
});
