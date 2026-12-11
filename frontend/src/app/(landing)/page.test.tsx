import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { meKey, type User } from "@/features/auth";
import LandingPage from "./page";

// next/image needs the Next.js runtime; the picture is decorative, so render nothing.
vi.mock("next/image", () => ({ default: () => null }));

/** The page as a guest sees it, or as someone on this step of their sign-up. */
function show(onboarding?: User["onboarding"]) {
  const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  qc.setQueryData(meKey, onboarding ? { name: "Ann Lee", onboarding } : null);
  render(
    <QueryClientProvider client={qc}>
      <LandingPage />
    </QueryClientProvider>,
  );
}

describe("Landing page", () => {
  it.each([
    ["verify_email", "Finish setup", "/verify-email"],
    ["travel_profile", "Finish setup", "/register/travel-profile"],
    ["done", "My trips", "/trips"],
  ] as const)("continues from %s instead of signing up again", (step, label, href) => {
    show(step);
    const links = screen.getAllByRole("link", { name: label });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toHaveAttribute("href", href);
    expect(screen.queryByRole("link", { name: /start planning free|get started/i })).toBeNull();
  });

  it("shows the headline and the main calls to action", () => {
    show();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /travel planning that starts with your passport/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /start planning free/i })).toHaveAttribute(
      "href",
      "/register",
    );
    expect(screen.getByRole("link", { name: /check a visa/i })).toHaveAttribute(
      "href",
      "/visa-check",
    );
  });

  it("starts with every FAQ answer closed and opens one at a time", async () => {
    show();
    const first = screen.getByRole("button", { name: /is the visa information accurate/i });
    const second = screen.getByRole("button", { name: /is wayfar free/i });
    expect(first).toHaveAttribute("aria-expanded", "false");
    expect(second).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(first);
    expect(first).toHaveAttribute("aria-expanded", "true");

    await userEvent.click(second);
    expect(first).toHaveAttribute("aria-expanded", "false");
    expect(second).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/don't need a credit card/i)).toBeVisible();
  });
});
