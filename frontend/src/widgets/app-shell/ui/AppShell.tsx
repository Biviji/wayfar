import Link from "next/link";
import type { ReactNode } from "react";
import { HeaderAccount } from "./HeaderAccount";
import { PageTransition } from "./PageTransition";
import { SideNav, type AppSection } from "./SideNav";

export type { AppSection };

const LOGO = "/wayfar-icon.svg";

const footerLinks = [
  ["/about", "About"],
  ["/help", "Help"],
  ["/privacy", "Privacy"],
  ["/terms", "Terms"],
  ["/cookies", "Cookies"],
] as const;

interface AppShellProps {
  slug?: string;
  label?: string;
  /** Highlighted sidebar item. Default: from the URL; null for none (error pages). */
  active?: AppSection | null;
  children: ReactNode;
}

/**
 * Frame of the app screens (boards Main, VisaCheck, Trips…): sidebar with the mountain
 * picture, top bar, page content and footer. On phones the sidebar becomes a 56px bar with a
 * burger menu (prototype.css + PrototypeRuntime handle .wf-side).
 * Rendered once by `app/(app)/layout.tsx`, so moving between app pages swaps only the content.
 */
export function AppShell({ slug = "app", label = "Wayfar", active, children }: AppShellProps) {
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
            // fixed width: wide page content must never squeeze the sidebar
            flex: "0 0 200px",
            width: 200,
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
              href="/"
              aria-label="Wayfar home"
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
          <SideNav active={active} />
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
            <div aria-hidden="true" style={{ flexGrow: 1 }} />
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
            <HeaderAccount />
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
            <PageTransition>{children}</PageTransition>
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
