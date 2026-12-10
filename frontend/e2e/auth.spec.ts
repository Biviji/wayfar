import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

/** A fresh email per run, so the tests never collide with earlier accounts. */
const email = `e2e-${Date.now()}@example.com`;
const PASSWORD = "Travel2026!";
const NEW_PASSWORD = "Mountains2027!";

async function latestMail(request: APIRequestContext, to: string) {
  await expect
    .poll(async () => {
      const res = await request.get("/api/dev/mail");
      const mails = (await res.json()) as { to: string; subject: string; body: string }[];
      return mails.find((m) => m.to === to) ?? null;
    })
    .not.toBeNull();
  const res = await request.get("/api/dev/mail");
  const mails = (await res.json()) as { to: string; subject: string; body: string }[];
  return mails.find((m) => m.to === to)!;
}

/** Open a country field's picker, search, and choose with the keyboard. */
async function pickCountry(page: Page, label: string, country: string) {
  await page.getByLabel(label, { exact: true }).click();
  const search = page.getByRole("combobox", { name: "Search a country" });
  await expect(search).toBeFocused();
  await search.fill(country);
  // Enter does nothing until the country list has loaded
  await expect(page.getByRole("option", { name: country }).first()).toBeVisible();
  await search.press("Enter");
  await expect(page.getByLabel(label, { exact: true })).toContainText(country);
}

const alert = (page: Page) =>
  page
    .getByRole("alert")
    .filter({ hasText: /thing|incorrect|code|expired/ })
    .first();

test.describe.configure({ mode: "serial" });

test("sign-up blocks every invalid field before continuing", async ({ page }) => {
  await page.goto("/register");
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();

  // placeholders
  await expect(page.getByLabel("Full name")).toHaveAttribute(
    "placeholder",
    "e.g. Viktoria Ivanova",
  );
  await expect(page.getByLabel("Email", { exact: true })).toHaveAttribute(
    "placeholder",
    "name@example.com",
  );

  // empty form
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Enter your full name")).toBeVisible();
  await expect(page.getByText("Enter a full email address, like name@example.com")).toBeVisible();
  await expect(page.getByText("Use at least 8 characters, including a number")).toBeVisible();
  await expect(page.getByText("Please agree to the Terms of use to continue")).toBeVisible();
  await expect(page).toHaveURL(/\/register$/);

  // fix them one by one; errors clear as you type
  await page.getByLabel("Full name").fill("Viktoria Ivanova");
  await page.getByLabel("Email", { exact: true }).fill("viktoria@example");
  await page.getByLabel("Password", { exact: true }).fill("wayfar");
  await expect(page.getByText("Password strength: Too weak")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Email", { exact: true })).toHaveAttribute("aria-invalid", "true");
  await expect(page).toHaveURL(/\/register$/);

  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await expect(page.getByText("Password strength: Good")).toBeVisible();
  await page.getByText("I agree to the").click();
  await expect(page.getByText("Fix")).toHaveCount(0);

  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/verify-email$/);
  // in the top bar and in the text above the code
  await expect(page.getByText(email)).toHaveCount(2);
});

async function signUpAgain(page: Page, password: string) {
  await page.context().clearCookies();
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Viktoria Ivanova");
  await page.getByLabel("Email", { exact: true }).fill(email.toUpperCase());
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByText("I agree to the").click();
  await page.getByRole("button", { name: "Continue" }).click();
}

test("signing up again before the code is entered continues", async ({ page }) => {
  await signUpAgain(page, PASSWORD);
  await expect(page).toHaveURL(/\/verify-email$/);
});

test("verify email, then travel profile with validation, then the app", async ({
  page,
  request,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  // unverified accounts are sent back to step 2
  await expect(page).toHaveURL(/\/verify-email$/);

  // a wrong code is rejected
  const code = (await latestMail(request, email)).subject.match(/\d{6}/)![0];
  const wrong = code === "000000" ? "111111" : "000000";
  await page.getByLabel("6-digit code").fill(wrong);
  await expect(
    page.getByText("That code isn't right. Check the email and try again."),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/verify-email$/);

  // the right one moves on (submits by itself after 6 digits)
  await page.getByLabel("6-digit code").fill(code);
  await expect(page).toHaveURL(/\/register\/travel-profile$/);

  // step 3: nothing filled in
  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page.getByText("Choose the country that issued your passport")).toBeVisible();
  await expect(page.getByText("Enter your passport's expiry date")).toBeVisible();

  await pickCountry(page, "Citizenship (passport country) *", "Russia");
  // an expired passport can't be picked: past days are disabled in the calendar
  await page.getByLabel("Passport expiry date *").click();
  const calendar = page.getByRole("dialog", { name: "Choose a date" });
  await expect(calendar).toBeVisible();
  await expect(calendar.getByRole("button", { name: "Previous month" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(calendar).toBeHidden();

  // the same citizenship twice is not accepted
  await page.getByRole("button", { name: "Add another citizenship" }).click();
  await pickCountry(page, "Other citizenship 1", "Russia");
  await page.getByLabel("Passport expiry date *").click();
  await page.getByRole("button", { name: /choose a year/ }).click();
  await page.getByRole("option", { name: "2030" }).click();
  await page.getByRole("button", { name: /^\w+day, 15 / }).click();
  await expect(page.getByLabel("Passport expiry date *")).toContainText("2030");
  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page.getByText("Each citizenship can be added once")).toBeVisible();
  await page.getByRole("button", { name: "Remove other citizenship 1" }).click();

  await pickCountry(page, "Country of residence", "Malaysia");
  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page).toHaveURL(/\/trips\/new$/);
});

test("signing up again with a finished account: log in, or the right password", async ({
  page,
}) => {
  await signUpAgain(page, "not-my-password-1");
  await expect(page.getByText("You already have an account with this email.")).toBeVisible();
  // the one under the email field, which fills in the address
  await page.getByRole("form").getByRole("link", { name: "Log in" }).first().click();
  await expect(page).toHaveURL(/\/login\?email=/);
  // by role: the sign-up page stays in the document, hidden
  await expect(page.getByRole("textbox", { name: "Email" })).toHaveValue(email);

  await signUpAgain(page, PASSWORD);
  await expect(page).toHaveURL(/\/trips$/);
});

test("app pages need a session; log in validates and checks the password", async ({ page }) => {
  await page.context().clearCookies();
  await page.goto("/trips");
  await expect(page).toHaveURL(/\/login\?next=%2Ftrips$/);

  await page.getByRole("button", { name: "Log in" }).click();

  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("not-my-password-1");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(alert(page)).toHaveText("Email or password is incorrect.");

  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/trips$/);
});

test("forgot password → email link → new password", async ({ page, request }) => {
  await page.context().clearCookies();
  await page.goto("/forgot-password");
  await page.getByLabel("Email", { exact: true }).fill("not-an-email");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText("Enter a full email address, like name@example.com")).toBeVisible();

  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page).toHaveURL(/\/check-email$/);
  await expect(page.getByText(email)).toBeVisible();

  const mail = await latestMail(request, email);
  const link = mail.body.match(/\/reset-password\?token=[\w-]+/)![0];
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "Set a new password" })).toBeVisible();

  await page.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
  await page.getByLabel("Confirm new password").fill("something-else-1");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("Passwords don't match")).toBeVisible();

  await page.getByLabel("Confirm new password").fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page).toHaveURL(/\/trips$/);

  // the link can't be used again
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "This link has expired" })).toBeVisible();
});
