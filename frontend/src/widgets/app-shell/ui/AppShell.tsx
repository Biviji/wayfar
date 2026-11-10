import Link from "next/link";
import type { ReactNode } from "react";
import { UserAvatarLink } from "./UserAvatarLink";

export type AppSection = "trip-plan" | "trips" | "visa-check" | "saved" | "settings";

const LOGO =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'%3E%3Cdefs%3E%3ClinearGradient id='blue' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%2360B8FC'/%3E%3Cstop offset='0.48' stop-color='%23347EF1'/%3E%3Cstop offset='1' stop-color='%231959E6'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='512' height='512' rx='112' fill='url%28%23blue%29'/%3E%3Cpath d='M119 296 A155 155 0 0 1 315 112' fill='none' stroke='white' stroke-width='30' stroke-linecap='round'/%3E%3Cpath d='M393 216 A155 155 0 0 1 197 400' fill='none' stroke='%23E4EEFF' stroke-width='30' stroke-linecap='round'/%3E%3Cpath d='M211 221 Q215 215 222 211 L365 142 Q377 136 371 148 L301 290 Q298 296 291 300 L148 370 Q136 376 142 364 Z' fill='white'/%3E%3Ccircle cx='256' cy='256' r='27' fill='%232874EE'/%3E%3C/svg%3E";

const icon = (paths: ReactNode) => (
  <svg
    aria-hidden="true"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ flexShrink: 0 }}
  >
    {paths}
  </svg>
);

const NAV: { id: AppSection; href: string; label: string; icon: ReactNode }[] = [
  {
    id: "trips",
    href: "/trips",
    label: "My Trips",
    icon: icon(
      <>
        <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" />
        <path d="M9 4v14M15 6v14" />
      </>,
    ),
  },
  {
    id: "trip-plan",
    href: "/trips/new",
    label: "Trip Plan",
    icon: icon(
      <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />,
    ),
  },
  {
    id: "visa-check",
    href: "/visa-check",
    label: "Visa check",
    icon: icon(
      <>
        <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />
        <path d="m9 12 2 2 4-4" />
      </>,
    ),
  },
  {
    id: "saved",
    href: "/saved",
    label: "Saved",
    icon: icon(
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />,
    ),
  },
  {
    id: "settings",
    href: "/settings",
    label: "Settings",
    icon: icon(
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
      </>,
    ),
  },
];

const footerLinks = [
  ["/about", "About"],
  ["/help", "Help"],
  ["/privacy", "Privacy"],
  ["/terms", "Terms"],
  ["/cookies", "Cookies"],
] as const;

interface AppShellProps {
  slug: string;
  label: string;
  active: AppSection;
  children: ReactNode;
}

/**
 * Frame of every logged-in screen (boards Main, VisaCheck, Trips…): sidebar with the mountain
 * picture, top bar, page content and footer. On phones the sidebar becomes a 56px bar with a
 * burger menu (prototype.css + PrototypeRuntime handle .wf-side).
 */
export function AppShell({ slug, label, active, children }: AppShellProps) {
  return (
    <section className="screen" data-slug={slug} data-live="" aria-label={label}>
      <div
        style={{
          position: "relative",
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
          className="wf-side"
          style={{
            flex: "1 1 200px",
            maxWidth: 208,
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            background: "var(--surface)",
            borderRight: "1px solid var(--border)",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "relative",
              zIndex: 1,
              padding: "20px 20px 12px",
              fontSize: 19,
              fontWeight: 700,
              letterSpacing: "-0.01em",
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <Link
              href="/trips"
              style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--ink)" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- inline SVG logo */}
              <img
                src={LOGO}
                alt=""
                aria-hidden="true"
                width={28}
                height={28}
                style={{ display: "block", width: 28, height: 28, flexShrink: 0, borderRadius: 6 }}
              />
              <span>Wayfar</span>
            </Link>
          </div>
          <nav
            aria-label="Main"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 4,
              padding: 12,
              position: "relative",
              zIndex: 1,
            }}
          >
            {NAV.map((item) => {
              const isActive = item.id === active;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "10px 12px",
                    borderRadius: 8,
                    fontSize: 13,
                    ...(isActive
                      ? {
                          background: "var(--accent-soft)",
                          color: "var(--accent)",
                          fontWeight: 600,
                        }
                      : { color: "var(--text)" }),
                  }}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
          <div
            className="wf-art"
            aria-hidden="true"
            style={{ position: "absolute", inset: 0, zIndex: 0, pointerEvents: "none" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- decorative background */}
            <img
              src="/images/prototype/side.webp"
              alt=""
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 0,
                width: "100%",
                height: "auto",
                display: "block",
              }}
            />
            <div
              style={{
                position: "absolute",
                inset: 0,
                background:
                  "linear-gradient(180deg, #FFFFFF 0px, #FFFFFF 330px, rgba(255, 255, 255, 0.85) 400px, rgba(255, 255, 255, 0.4) 480px, rgba(255, 255, 255, 0) 580px)",
              }}
            />
          </div>
          <div style={{ flexGrow: 1, minHeight: 420 }} />
        </aside>

        <div style={{ flex: "999 1 560px", minWidth: 0, display: "flex", flexDirection: "column" }}>
          <header
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 16,
              padding: "0 24px",
              minHeight: 60,
              background: "var(--surface)",
              borderBottom: "1px solid var(--border)",
            }}
          >
            <nav
              aria-label="Sections"
              style={{ display: "flex", gap: 28, fontSize: 13, flexGrow: 1 }}
            >
              <Link href="/trips" style={{ color: "var(--text)" }}>
                Trips
              </Link>
              <Link href="/explore" style={{ color: "var(--text)" }}>
                Explore
              </Link>
              <Link href="/saved" style={{ color: "var(--text)" }}>
                Saved
              </Link>
            </nav>
            <Link
              href="/search"
              aria-label="Search"
              style={{
                width: 40,
                height: 40,
                borderRadius: 8,
                color: "var(--ink)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </Link>
            <Link
              href="/notifications"
              aria-label="Notifications"
              style={{
                width: 40,
                height: 40,
                borderRadius: 8,
                color: "var(--ink)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" />
              </svg>
            </Link>
            <UserAvatarLink />
          </header>

          <main
            style={{
              flexGrow: 1,
              padding: "24px max(16px, 3vw) 32px",
              display: "flex",
              flexDirection: "column",
              gap: 20,
            }}
          >
            {children}
          </main>

          <footer
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px 24px",
              padding: "20px 24px 24px",
              borderTop: "1px solid var(--border)",
              fontSize: 12,
            }}
          >
            <span style={{ fontWeight: 600, color: "var(--ink)" }}>© 2026 Wayfar</span>
            <nav aria-label="Footer" style={{ display: "flex", flexWrap: "wrap", gap: 24 }}>
              {footerLinks.map(([href, text]) => (
                <Link key={href} href={href} style={{ color: "var(--text)" }}>
                  {text}
                </Link>
              ))}
            </nav>
          </footer>
        </div>
      </div>
    </section>
  );
}
