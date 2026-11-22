import { expect, test } from "@playwright/test";

test("help search finds an answer and keeps it in the URL", async ({ page }) => {
  await page.goto("/help");
  await page.getByRole("searchbox", { name: "Search help articles" }).fill("delete account");
  await expect(page).toHaveURL(/\?q=delete\+account/);
  await expect(page.getByRole("heading", { name: "Results for “delete account”" })).toBeVisible();
  // the only match opens straight away
  await expect(page.getByText("Settings → Login & security → Delete account")).toBeVisible();

  await page.getByRole("searchbox", { name: "Search help articles" }).fill("zzzz");
  await expect(page.getByText("No answers match that yet")).toBeVisible();
});

test("topics filter the answers and a link opens one", async ({ page }) => {
  await page.goto("/help#file-types");
  await expect(page.getByText("PDF, JPG or PNG, up to 20 MB each", { exact: false })).toBeVisible();

  await page.getByRole("button", { name: /Visas and entry rules/ }).click();
  await expect(page).toHaveURL(/topic=visas/);
  await expect(page.getByText("How accurate is the visa information?")).toBeVisible();
  await expect(page.getByText("What files can I upload?")).toBeHidden();
  await expect(page.getByRole("link", { name: "Contact support" })).toHaveAttribute(
    "href",
    /^mailto:/,
  );
});
