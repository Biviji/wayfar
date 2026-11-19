import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { traveller } from "./helpers";

const photo = path.join(__dirname, "../public/images/countries/japan.jpg");

/** Picks the file through `open` (a browse link or Upload button) and saves it as `title`. */
async function upload(page: Page, open: () => Promise<void>, title: string) {
  const chooser = page.waitForEvent("filechooser");
  await open();
  await (await chooser).setFiles(photo);
  const dialog = page.getByRole("dialog", { name: "Upload document" });
  await expect(dialog.getByText("Uploaded")).toBeVisible();
  await dialog.getByLabel("Title *").fill(title);
  await dialog.getByRole("button", { name: "Save document" }).click();
  await expect(dialog).toBeHidden();
}

test("documents: one way to upload, the same files in every step", async ({ browser }) => {
  const me = await traveller(browser, "Doc Keeper", "dockeeper");
  const page = me.page;
  const res = await me.context.request.post("/api/trips", {
    data: {
      title: "Japan docs",
      destination: "JP",
      start_date: "2027-03-02",
      end_date: "2027-03-09",
    },
  });
  const trip = (await res.json()) as { id: string };

  // the trip page, empty: only the drop area (its "browse"), no second Upload button
  await page.goto(`/trips/${trip.id}/documents`);
  await expect(page.getByText("Keep this trip's documents here.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Upload" })).toHaveCount(0);
  await upload(page, () => page.getByRole("button", { name: "browse" }).click(), "Passport");

  // with a file: only the Upload button (no drop area, no search for one file)
  await expect(page.getByRole("link", { name: /^Passport/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Upload" })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "browse" })).toHaveCount(0);
  await expect(page.getByRole("searchbox", { name: "Search documents" })).toHaveCount(0);

  // step 2, Organize: the same files, and upload from there
  await page.goto(`/trips/${trip.id}/organize`);
  await expect(page.getByRole("heading", { level: 2, name: "Documents" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Passport/ })).toBeVisible();
  await upload(
    page,
    () => page.getByRole("button", { name: "Upload" }).click(),
    "Travel insurance policy",
  );
  await expect(page.getByRole("link", { name: /^Travel insurance policy/ })).toBeVisible();
  if (process.env.SHOT)
    await page.screenshot({ path: `${process.env.SHOT}-organize.png`, fullPage: true });

  // step 4, Travel: Essential documents point to them, the Documents tab lists them
  await page.goto(`/trips/${trip.id}/travel`);
  const essentials = page.getByRole("region", { name: "Essential documents" });
  await expect(essentials.getByText(/Passport uploaded/)).toBeVisible();
  await expect(essentials.getByText("japan.jpg")).toBeVisible();
  await page.getByRole("button", { name: "Documents" }).click();
  await expect(page.getByRole("link", { name: /^Passport/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Travel insurance policy/ })).toBeVisible();
  if (process.env.SHOT)
    await page.screenshot({ path: `${process.env.SHOT}-travel.png`, fullPage: true });

  // and the trip page shows the same two
  await page.goto(`/trips/${trip.id}/documents`);
  await expect(page.getByRole("link", { name: /^Travel insurance policy/ })).toBeVisible();
  if (process.env.SHOT)
    await page.screenshot({ path: `${process.env.SHOT}-page.png`, fullPage: true });
  await me.context.close();
});
