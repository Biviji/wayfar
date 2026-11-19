import { expect, test, type Locator } from "@playwright/test";
import { traveller } from "./helpers";

const iso = (offset: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

/** Opens the Wayfar calendar of a date field and picks the day (moving months if needed). */
async function pickDate(scope: Locator, label: string, day: string) {
  await scope.getByLabel(label).click();
  const name = new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const button = scope.getByRole("button", { name, exact: true });
  for (let i = 0; i < 12 && !(await button.isVisible()); i++) {
    await scope.getByRole("button", { name: "Next month" }).click();
  }
  await button.click();
}

test("plan a trip day by day: add, check, edit, move and delete activities", async ({
  browser,
}) => {
  const me = await traveller(browser, "Day Planner", "dayplanner");
  const page = me.page;
  const res = await me.context.request.post("/api/trips", {
    data: { title: "Tokyo week", destination: "JP", start_date: iso(30), end_date: iso(36) },
  });
  expect(res.status()).toBe(201);
  const trip = (await res.json()) as { id: string };

  // from the trip's schedule into the plan
  await page.goto(`/trips/${trip.id}`);
  await page.getByRole("link", { name: "Add plan" }).click();
  await expect(page).toHaveURL(new RegExp(`/trips/${trip.id}/plan`));
  await expect(page.getByRole("heading", { level: 1, name: "Build your itinerary" })).toBeVisible();
  await expect(page.getByText("Nothing planned for this day yet")).toBeVisible();
  await expect(page.getByText("Day 1 of 7")).toBeVisible();

  // the form checks what the server checks
  await page.getByRole("button", { name: "Add activity" }).click();
  const dialog = page.getByRole("dialog", { name: "Add activity" });
  await dialog.getByRole("button", { name: "Add activity" }).click();
  await expect(dialog.getByText("Say what you're doing, e.g. Visit Senso-ji Temple")).toBeVisible();
  await dialog.getByLabel("Activity *").fill("Visit Senso-ji Temple");
  await dialog.getByLabel("Start").fill("12:00");
  await dialog.getByLabel("End").fill("10:00");
  await dialog.getByRole("button", { name: "Add activity" }).click();
  await expect(dialog.getByText("The end time must be after the start")).toBeVisible();
  await dialog.getByLabel("Start").fill("10:00");
  await dialog.getByLabel("End").fill("12:00");
  await dialog.getByLabel("Place").fill("Senso-ji, Asakusa");
  await dialog.getByRole("button", { name: "Add activity" }).click();
  await expect(dialog).toBeHidden();

  // an untimed activity goes after the timed ones
  await page.getByRole("button", { name: "Add activity" }).click();
  await dialog.getByLabel("Activity *").fill("Buy a Suica card");
  await dialog.getByText("Transport", { exact: true }).click();
  await dialog.getByRole("button", { name: "Add activity" }).click();
  await expect(dialog).toBeHidden();
  const rows = page.locator("#plan-day ol > li");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Visit Senso-ji Temple");
  await expect(rows.nth(0)).toContainText("10:00–12:00 · Senso-ji, Asakusa");
  await expect(rows.nth(1)).toContainText("Any time");
  await expect(page.getByText("1 / 7 days")).toBeVisible();

  // edit: rename and move to day 3; the page follows it there
  await page.getByRole("button", { name: "Options for Visit Senso-ji Temple" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  const edit = page.getByRole("dialog", { name: "Edit activity" });
  await edit.getByLabel("Activity *").fill("Senso-ji at sunrise");
  await edit.getByLabel("Day").click();
  await edit.getByRole("option").nth(2).click();
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByText("Day 3 of 7")).toBeVisible();
  await expect(rows).toHaveCount(1);
  await expect(rows.nth(0)).toContainText("Senso-ji at sunrise");
  await expect(page.getByText("2 / 7 days", { exact: true })).toBeVisible();

  // the chosen day is in the URL, so a reload stays on it
  await expect(page).toHaveURL(new RegExp(`day=${iso(32)}`));
  await page.reload();
  await expect(page.getByText("Day 3 of 7")).toBeVisible();
  await expect(rows.nth(0)).toContainText("Senso-ji at sunrise");

  // delete, after confirming
  await page.getByRole("button", { name: "Options for Senso-ji at sunrise" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page
    .getByRole("dialog", { name: "Delete this activity?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByText("Nothing planned for this day yet")).toBeVisible();

  // another traveller can't open this plan
  const other = await traveller(browser, "Someone Else", "someoneelse");
  await other.page.goto(`/trips/${trip.id}/plan`);
  await expect(
    other.page.getByRole("heading", { name: "We couldn't find this trip" }),
  ).toBeVisible();

  await other.context.close();
  await me.context.close();
});

test("the trip flow: create → organize → plan → travel", async ({ browser }) => {
  const me = await traveller(browser, "Flow Traveller", "flow");
  const page = me.page;

  // 1. Create: a dated trip goes on to Organize
  await page.goto(`/trips/new?to=JP&depart=${iso(20)}&return=${iso(26)}`);
  await page.getByLabel("Trip name").fill("Tokyo flow");
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page).toHaveURL(/\/organize$/);
  await expect(page.getByRole("heading", { level: 1, name: "Organize your trip" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Trip steps" })).toContainText("Organize");
  await expect(page.getByText("Final entry decisions are made by border officials.")).toBeVisible();
  // still being planned: it's a draft until the last step saves it
  const tripUrl = page.url();
  await page.goto("/trips");
  await expect(page.getByRole("tab", { name: /Drafts/ })).toContainText("1");
  await page.goto(tripUrl);

  // 2. Organize: a flight (arriving the next day), a stay, a ticket that goes on the plan
  await page.getByRole("button", { name: "Add flight" }).click();
  const flight = page.getByRole("dialog", { name: "Add flight" });
  await flight.getByLabel("Flight number *").fill("hello");
  await flight.getByRole("button", { name: "Save flight" }).click();
  await expect(flight.getByText("Enter the flight number, e.g. MH 88")).toBeVisible();
  await flight.getByLabel("Flight number *").fill("lh 714");
  await pickDate(flight, "Date *", iso(20));
  await flight.getByLabel("Departs").fill("21:40");
  await flight.getByLabel("Arrives").fill("17:35");
  await flight.getByLabel("From").fill("FRA Frankfurt");
  await flight.getByLabel("To").fill("HND Tokyo Haneda");
  await flight.getByRole("button", { name: "Save flight" }).click();
  await expect(flight).toBeHidden();
  await expect(page.getByText("Flight LH 714")).toBeVisible();
  await expect(page.getByText(/17:35 \+1 day/)).toBeVisible();

  await page.getByRole("button", { name: "Add stay" }).click();
  const stay = page.getByRole("dialog", { name: "Add stay" });
  await stay.getByLabel("Hotel or property *").fill("Shinjuku Granbell Hotel");
  await pickDate(stay, "Check-in *", iso(21));
  await stay.getByRole("button", { name: "Choose a time" }).first().click();
  await stay.getByRole("listbox", { name: "Hour" }).getByRole("option", { name: "15" }).click();
  await stay.getByRole("listbox", { name: "Min" }).getByRole("option", { name: "00" }).click();
  await expect(stay.getByLabel("Check-in time")).toHaveValue("15:00");
  await pickDate(stay, "Check-out *", iso(26));
  await stay.getByRole("button", { name: "Save stay" }).click();
  await expect(stay).toBeHidden();
  await expect(page.getByText(/5 nights/)).toBeVisible();

  await page.getByRole("button", { name: "Add ticket" }).click();
  const ticket = page.getByRole("dialog", { name: "Add ticket or activity" });
  await ticket.getByLabel("Name *").fill("teamLab Planets");
  await pickDate(ticket, "Date *", iso(22));
  await ticket.getByLabel("Time", { exact: true }).fill("10:30");
  await expect(ticket.getByLabel(/Also add to the itinerary/)).toBeChecked();
  await ticket.getByRole("button", { name: "Save ticket" }).click();
  await expect(ticket).toBeHidden();

  // 3. Plan: the bookings show on their days, the ticket is already planned
  await page.getByRole("link", { name: "Continue to plan" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Build your itinerary" })).toBeVisible();
  await page.goto(`${page.url().split("?")[0]}?day=${iso(21)}`);
  await expect(page.getByText("Check in: Shinjuku Granbell Hotel")).toBeVisible();
  await expect(page.getByText("Flight LH 714 lands")).toBeVisible();
  await page.goto(`${page.url().split("?")[0]}?day=${iso(22)}`);
  await expect(page.locator("#plan-day ol > li")).toContainText(["teamLab Planets"]);

  // 4. Travel: the trip's page, its schedule showing the bookings by the hour
  // the last step saves the new trip: it leaves Drafts for Upcoming
  await page.getByRole("button", { name: "Save trip" }).click();
  await expect(page).toHaveURL(/\/travel$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Everything when you need it" }),
  ).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Trip steps" })).toContainText("Travel");
  // the trip's own page has the schedule
  await page.goto(page.url().replace(/\/travel$/, ""));
  await expect(page.getByRole("navigation", { name: "Trip sections" })).toBeVisible();
  // the departure and the landing the next day (both in the trip's first week)
  await expect(page.getByRole("link", { name: /Flight LH 714/ })).toHaveCount(2);
  await expect(page.getByRole("link", { name: /teamLab Planets/ })).toBeVisible();
  await page.goto("/trips");
  await expect(page.getByRole("tab", { name: /Upcoming/ })).toContainText("1");
  await expect(page.getByRole("tab", { name: /Drafts/ })).toContainText("0");
  await me.context.close();
});

test("a hotel chosen on the map is on the day's route", async ({ browser }) => {
  const me = await traveller(browser, "Route Hotel", "routehotel");
  const page = me.page;
  const res = await me.context.request.post("/api/trips", {
    data: { title: "Tokyo stay", destination: "JP", start_date: iso(40), end_date: iso(43) },
  });
  const trip = (await res.json()) as { id: string };
  const stay = await me.context.request.post(`/api/trips/${trip.id}/bookings/stays`, {
    data: {
      title: "Shinjuku Granbell Hotel",
      address: "2-14-5 Kabukicho, Shinjuku, Tokyo",
      lat: 35.6953,
      lng: 139.7022,
      start_date: iso(40),
      start_time: "15:00",
      end_date: iso(43),
    },
  });
  expect(stay.status()).toBe(201);

  // the check-in day: the hotel is a stop on the map
  await page.goto(`/trips/${trip.id}/plan?day=${iso(40)}`);
  await expect(
    page.getByRole("img", { name: "1. Check in: Shinjuku Granbell Hotel, 15:00" }),
  ).toBeVisible();
  await expect(page.getByText("The stop is on the map.")).toBeVisible();
  // a day in between has nothing of its own
  await page.goto(`/trips/${trip.id}/plan?day=${iso(41)}`);
  await expect(page.getByText(/Nothing planned on/)).toBeVisible();
  // the check-out day
  await page.goto(`/trips/${trip.id}/plan?day=${iso(43)}`);
  await expect(page.getByRole("img", { name: /Check out: Shinjuku Granbell Hotel/ })).toBeVisible();
  await me.context.close();
});
