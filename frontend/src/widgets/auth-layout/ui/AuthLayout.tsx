import Link from "next/link";
import type { ReactNode } from "react";

export interface AuthAside {
  title: string;
  text: string;
  /** Tick list under the text (sign-up board). */
  bullets?: string[];
}

interface AuthLayoutProps {
  slug: string;
  label: string;
  aside: AuthAside;
  /** Top-right of the form column, e.g. "New to Wayfar? Create an account". */
  topBar: ReactNode;
  /** Padding around the card area (boards use 24/16/48 or 8/16/40). */
  contentPadding?: string;
  children: ReactNode;
}

const LOGO =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'%3E%3Cdefs%3E%3ClinearGradient id='blue' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%2360B8FC'/%3E%3Cstop offset='0.48' stop-color='%23347EF1'/%3E%3Cstop offset='1' stop-color='%231959E6'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='512' height='512' rx='112' fill='url%28%23blue%29'/%3E%3Cpath d='M119 296 A155 155 0 0 1 315 112' fill='none' stroke='white' stroke-width='30' stroke-linecap='round'/%3E%3Cpath d='M393 216 A155 155 0 0 1 197 400' fill='none' stroke='%23E4EEFF' stroke-width='30' stroke-linecap='round'/%3E%3Cpath d='M211 221 Q215 215 222 211 L365 142 Q377 136 371 148 L301 290 Q298 296 291 300 L148 370 Q136 376 142 364 Z' fill='white'/%3E%3Ccircle cx='256' cy='256' r='27' fill='%232874EE'/%3E%3C/svg%3E";

const footerLinks = [
  ["/about", "About"],
  ["/help", "Help"],
  ["/privacy", "Privacy"],
  ["/terms", "Terms"],
  ["/cookies", "Cookies"],
] as const;

/**
 * Frame of every sign-in screen (boards Login, Register, Forgot…): mountain art panel on the
 * left, form column with a top link, centred card and footer on the right. The art panel hides
 * below 760px (prototype.css: .wf-auth-art).
 */
export function AuthLayout({
  slug,
  label,
  aside,
  topBar,
  contentPadding = "24px 16px 48px",
  children,
}: AuthLayoutProps) {
  return (
    <section className="screen" data-slug={slug} data-live="" aria-label={label}>
      <div
        style={{
          minHeight: "100vh",
          boxSizing: "border-box",
          display: "flex",
          flexWrap: "wrap",
          background: "var(--bg)",
          color: "var(--ink)",
          fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
          fontSize: 14,
        }}
      >
        <aside
          className="wf-auth-art"
          style={{
            flex: "1 1 420px",
            maxWidth: 520,
            position: "relative",
            overflow: "hidden",
            background: "var(--surface)",
            borderRight: "1px solid var(--border)",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- decorative, sized by CSS */}
          <img
            src="/images/prototype/side.webp"
            alt=""
            aria-hidden="true"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "center bottom",
              display: "block",
            }}
          />
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              background:
                "linear-gradient(180deg, #FFFFFF 0px, #FFFFFF 400px, rgba(255, 255, 255, 0.82) 470px, rgba(255, 255, 255, 0.35) 560px, rgba(255, 255, 255, 0) 660px)",
            }}
          />
          <div
            style={{
              position: "relative",
              zIndex: 1,
              padding: "32px 40px",
              display: "flex",
              flexDirection: "column",
              gap: 28,
            }}
          >
            <Link
              href="/"
              style={{
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: "-0.01em",
                color: "var(--ink)",
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                alignSelf: "flex-start",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- inline SVG logo */}
              <img
                src={LOGO}
                alt=""
                aria-hidden="true"
                width={32}
                height={32}
                style={{ display: "block", width: 32, height: 32, flexShrink: 0, borderRadius: 7 }}
              />
              <span>Wayfar</span>
            </Link>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, maxWidth: 340 }}>
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 700,
                  lineHeight: 1.2,
                  letterSpacing: "-0.02em",
                  color: "var(--heading)",
                }}
              >
                {aside.title}
              </div>
              <div style={{ fontSize: 13, lineHeight: 1.55, color: "var(--text)" }}>
                {aside.text}
              </div>
            </div>
            {aside.bullets ? (
              <ul
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                  fontSize: 13,
                  color: "var(--heading)",
                  listStyle: "none",
                  margin: 0,
                  padding: 0,
                }}
              >
                {aside.bullets.map((b) => (
                  <li key={b} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: "50%",
                        background: "var(--accent-soft)",
                        color: "var(--accent)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <svg
                        width="11"
                        height="11"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m5 12 5 5 9-10" />
                      </svg>
                    </span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </aside>

        <main
          style={{ flex: "999 1 480px", minWidth: 0, display: "flex", flexDirection: "column" }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              alignItems: "center",
              gap: 8,
              padding: "20px 32px",
              fontSize: 13,
              color: "var(--text)",
            }}
          >
            {topBar}
          </div>
          <div
            style={{
              flexGrow: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: contentPadding,
            }}
          >
            {children}
          </div>
          <footer
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px 24px",
              padding: "20px 32px 24px",
              borderTop: "1px solid var(--border)",
              fontSize: 12,
            }}
          >
            <span style={{ fontWeight: 600, color: "var(--ink)" }}>© 2026 Wayfar</span>
            <nav aria-label="Footer" style={{ display: "flex", flexWrap: "wrap", gap: 24 }}>
              {footerLinks.map(([href, label]) => (
                <Link key={href} href={href} style={{ color: "var(--text)" }}>
                  {label}
                </Link>
              ))}
            </nav>
          </footer>
        </main>
      </div>
    </section>
  );
}

/** "New to Wayfar? Create an account" style link pair for the top bar. */
export function TopLink({ text, href, label }: { text: string; href: string; label: string }) {
  return (
    <>
      <span>{text}</span>
      <Link href={href} style={{ fontWeight: 600, color: "var(--text)" }}>
        {label}
      </Link>
    </>
  );
}

export const ASIDES = {
  explore: {
    title: "Explore the world, your way.",
    text: "Plan trips, keep visas and documents in one place, and travel with everything you need, even offline.",
  },
  signUp: {
    title: "Explore the world, your way.",
    text: "Plan trips, keep visas and documents in one place, and travel with everything you need, even offline.",
    bullets: [
      "Visa and entry rules for your passport",
      "Itineraries you can share with companions",
      "Tickets, bookings and documents in one place",
    ],
  },
  passport: {
    title: "Your passport decides the paperwork.",
    text: "Tell us once. Every trip you plan will show the visas and entry rules that apply to you.",
  },
  reset: {
    title: "Explore the world, your way.",
    text: "Your trips, visas and documents are safe. Reset your password to get back to them.",
  },
  welcomeBack: {
    title: "Welcome back.",
    text: "Log in again to pick up where you left off.",
  },
} satisfies Record<string, AuthAside>;
