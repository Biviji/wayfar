import path from "node:path";
import { expect, test } from "@playwright/test";
import { traveller } from "./helpers";

test("a trip can use your own cover photo, and go back to the default", async ({ browser }) => {
  const t = await traveller(browser, "Cover Maker", "covermaker");
  const res = await t.context.request.post("/api/trips", {
    data: {
      title: "Angola trip",
      destination: "AO",
      start_date: "2027-02-02",
      end_date: "2027-02-04",
    },
  });
  const trip = (await res.json()) as { id: string };
  await t.page.goto(`/trips/${trip.id}`);
  await t.page.getByRole("button", { name: "Change cover" }).click();
  const dialog = t.page.getByRole("dialog", { name: "Cover photo" });
  await dialog
    .getByText("Upload photo")
    .locator("input[type=file]")
    .setInputFiles(path.join(__dirname, "../public/images/countries/japan.jpg"));
  await expect(t.page.getByText("Cover photo saved")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Use the default photo" })).toBeVisible();
  if (process.env.SHOT) {
    await dialog.getByRole("button", { name: "Close" }).click();
    await t.page.screenshot({ path: process.env.SHOT });
    await t.page.getByRole("button", { name: "Change cover" }).click();
  }
  // the header shows the uploaded photo, from the API
  const header = t.page.locator("header [data-photo]").first();
  await expect(header).toHaveAttribute("style", /\/api\/trips\/.+\/cover\?v=/);
  await dialog.getByRole("button", { name: "Use the default photo" }).click();
  await expect(t.page.getByText("Back to the default cover")).toBeVisible();
  await expect(header).toHaveAttribute("style", /\/images\//);
  await t.context.close();
});
