import { expect, test, type APIRequestContext } from "@playwright/test";
import { PASSWORD, traveller } from "./helpers";

const day = (offset: number) => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10);

async function inviteLink(request: APIRequestContext, email: string) {
  let path = "";
  await expect
    .poll(async () => {
      const mails = (await (await request.get("/api/dev/mail")).json()) as {
        to: string;
        body: string;
      }[];
      path = mails.find((m) => m.to === email)?.body.match(/\/invite\/[\w-]+/)?.[0] ?? "";
      return path;
    })
    .not.toBe("");
  return path;
}

test("delete the account: download first, the shared trip stays with the companion", async ({
  browser,
}) => {
  const owner = await traveller(browser, "Viktoria Ivanova", "leaver");
  const ann = await traveller(browser, "Ann Lee", "heir");
  const req = owner.context.request;
  const shared = (await (
    await req.post("/api/trips", {
      data: { title: "Japan Trip", destination: "JP", start_date: day(30), end_date: day(44) },
    })
  ).json()) as { id: string };
  await req.post("/api/trips", { data: { title: "Georgia", destination: "GE" } });
  await req.post(`/api/trips/${shared.id}/invites`, { data: { email: ann.email, role: "editor" } });
  expect(
    (
      await ann.context.request.post(
        `/api${(await inviteLink(req, ann.email)).replace("/invite/", "/invites/")}/accept`,
      )
    ).status(),
  ).toBe(200);
  const me = (await (await req.get("/api/people/me")).json()) as { username: string };
  await ann.context.request.put(`/api/people/${me.username}/follow`);

  const page = owner.page;
  await page.goto("/settings");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Delete your Wayfar account?" });
  await expect(dialog.getByText(/Your profile, 2 trips, saved lists/)).toBeVisible();
  await expect(
    dialog.getByText("Your shared trip stays with your companions, without your files."),
  ).toBeVisible();
  await expect(dialog.getByText("Your 1 follower will no longer see your profile.")).toBeVisible();

  // Download your data: a zip of the account
  const download = page.waitForEvent("download");
  await dialog.getByRole("link", { name: "Download" }).click();
  expect((await download).suggestedFilename()).toMatch(/^wayfar-data-\d{4}-\d{2}-\d{2}\.zip$/);

  // a wrong password keeps everything
  await dialog.getByLabel("Enter your password to confirm").fill("not-my-password1");
  await dialog.getByRole("button", { name: "Delete account" }).click();
  await expect(dialog.getByText(/password/i).last()).toBeVisible();
  await expect(page).toHaveURL(/\/settings/);

  await dialog.getByLabel("Enter your password to confirm").fill(PASSWORD);
  await dialog.getByRole("button", { name: "Delete account" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("Your account was deleted")).toBeVisible();
  expect((await req.get("/api/auth/me")).status()).toBe(401);

  // Ann owns the shared trip now
  await ann.page.goto(`/trips/${shared.id}`);
  await expect(ann.page.getByRole("heading", { name: "Japan Trip" })).toBeVisible();
  await expect(ann.page.getByRole("button", { name: "Trip settings" })).toBeVisible();

  await owner.context.close();
  await ann.context.close();
});
