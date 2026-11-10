import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import LandingPage from "./page";

// next/image needs the Next.js runtime; the picture is decorative, so render nothing.
vi.mock("next/image", () => ({ default: () => null }));

describe("Landing page", () => {
  it("shows the headline and the main calls to action", () => {
    render(<LandingPage />);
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

  it("carries the 'with others' choice into sign-up", async () => {
    render(<LandingPage />);
    const group = screen.getByRole("group", { name: /how do you travel/i });
    await userEvent.click(within(group).getByRole("button", { name: /with others/i }));
    expect(within(group).getByRole("button", { name: /with others/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("link", { name: /start planning free/i })).toHaveAttribute(
      "href",
      "/register?travel=group",
    );
  });

  it("starts with every FAQ answer closed and opens one at a time", async () => {
    render(<LandingPage />);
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
