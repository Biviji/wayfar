import { expect, test, type APIRequestContext } from "@playwright/test";
import { traveller } from "./helpers";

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

test("invite a companion, they join, the owner changes their role", async ({ browser }) => {
  const owner = await traveller(browser, "Viktoria Ivanova", "owner");
  const ann = await traveller(browser, "Ann Lee", "ann");
  const created = await owner.context.request.post("/api/trips", {
    data: { title: "Japan Trip", destination: "JP", start_date: day(30), end_date: day(44) },
  });
  const trip = (await created.json()) as { id: string };

  // the owner invites Ann from the Share dialog
  const page = owner.page;
  await page.goto(`/trips/${trip.id}`);
  await page.getByRole("button", { name: "Share" }).click();
  const share = page.getByRole("dialog", { name: "Share Japan Trip" });
  await share.getByPlaceholder("Add people by email").fill(ann.email);
  await share.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(share.getByText("Invite sent · waiting to join")).toBeVisible();

  // Ann opens the link from her email and joins
  const link = await inviteLink(owner.context.request, ann.email);
  await ann.page.goto(link);
  await expect(ann.page.getByRole("heading", { name: "Japan Trip" })).toBeVisible();
  await expect(ann.page.getByText("You'll be able to edit")).toBeVisible();
  await ann.page.getByRole("button", { name: "Accept and join" }).click();
  await expect(ann.page).toHaveURL(new RegExp(`/trips/${trip.id}$`));
  await expect(ann.page.getByText("Viktoria Ivanova and you").first()).toBeVisible();
  // documents and the journal stay with the owner
  await expect(ann.page.getByRole("link", { name: "Documents" })).toHaveCount(0);

  // the owner sees Ann and makes her a viewer
  await page.reload();
  await expect(share.getByText("Ann Lee")).toBeVisible();
  await share.getByRole("button", { name: /Role for Ann Lee/ }).click();
  await page.getByRole("menuitemradio", { name: /Can view/ }).click();
  await expect(share.getByRole("button", { name: /Role for Ann Lee: Can view/ })).toBeVisible();

  // as a viewer, Ann can't open the planning steps
  await ann.page.goto(`/trips/${trip.id}/plan`);
  await expect(ann.page.getByRole("heading", { name: "You can view this trip" })).toBeVisible();

  await owner.context.close();
  await ann.context.close();
});

test("an invite link for someone without an account", async ({ browser }) => {
  const owner = await traveller(browser, "Viktoria Ivanova", "inviter");
  const created = await owner.context.request.post("/api/trips", {
    data: { title: "Georgia", destination: "GE" },
  });
  const trip = (await created.json()) as { id: string };
  const email = `e2e-newcomer-${Date.now()}@example.com`;
  await owner.context.request.post(`/api/trips/${trip.id}/invites`, {
    data: { email, role: "viewer" },
  });
  const link = await inviteLink(owner.context.request, email);

  const guest = await browser.newContext();
  const page = await guest.newPage();
  await page.goto(link);
  await expect(page.getByText("You'll be able to view")).toBeVisible();
  await expect(page.getByRole("link", { name: "Log in to accept" })).toBeVisible();
  // accepting starts sign-up with the invited address filled in
  await page.getByRole("button", { name: "Accept and join" }).click();
  await expect(page).toHaveURL(/\/register\?email=/);
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue(email);

  // declining ends the invite
  await page.goto(link);
  await page.getByRole("button", { name: "Decline" }).click();
  await expect(page.getByRole("heading", { name: "Invite declined" })).toBeVisible();
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "This invite no longer works" })).toBeVisible();

  await owner.context.close();
  await guest.close();
});

test("add companions while creating a trip: they get an invite", async ({ browser }) => {
  const owner = await traveller(browser, "Viktoria Ivanova", "creator");
  const ann = await traveller(browser, "Ann Lee", "annnew");
  const page = owner.page;
  await page.goto(`/trips/new?to=JP&depart=${day(30)}&return=${day(44)}`);

  const companions = page.getByRole("group", { name: "Companions" });
  await expect(companions.getByText("You", { exact: true })).toBeVisible();
  await companions.getByRole("button", { name: "Add" }).click();
  const email = companions.getByLabel("Companion's email address");
  await email.fill("not-an-email");
  await email.press("Enter");
  await expect(companions.getByRole("alert")).toHaveText(/full email address/);
  await email.fill(ann.email);
  await email.press("Enter");
  await expect(companions.getByRole("button", { name: `Remove ${ann.email}` })).toBeVisible();
  await expect(page.getByLabel("Trip summary").getByText(/2 travellers/)).toBeVisible();

  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page).toHaveURL(/\/organize$/);
  await expect(page.getByText(/Invite sent/)).toBeVisible();
  // the email reached Ann
  await inviteLink(owner.context.request, ann.email);
});
