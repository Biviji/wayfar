import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { COOKIES, LegalPage, PRIVACY, TERMS } from "..";

const text = (doc: typeof PRIVACY) => {
  const { container, unmount } = render(<LegalPage doc={doc} path="/x" />);
  const t = container.textContent ?? "";
  unmount();
  return t;
};

describe("legal pages", () => {
  it("name the providers that really handle data, and no template leftovers", () => {
    const t = text(PRIVACY);
    for (const name of ["Hetzner", "Resend", "Sentry", "MapTiler", "Google"]) {
      expect(t).toContain(name);
    }
    for (const doc of [PRIVACY, TERMS, COOKIES]) {
      const all = text(doc);
      expect(all).not.toMatch(/Template, not legal advice|\[Company|\[hosting|\[email provider/);
      // features Wayfar doesn't have
      expect(all).not.toMatch(/expenses|packing lists|offline|analytics cookies, only/i);
    }
  });

  it("links every section from the contents", () => {
    render(<LegalPage doc={TERMS} path="/terms" />);
    const nav = screen.getByRole("navigation", { name: "On this page" });
    for (const s of TERMS.sections) {
      expect(within(nav).getByRole("link", { name: s.title })).toHaveAttribute("href", `#${s.id}`);
      expect(document.getElementById(s.id)).not.toBeNull();
    }
    expect(within(nav).getByRole("link", { name: "Terms of use" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
