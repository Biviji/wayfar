"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export type AppSection = "trip-plan" | "trips" | "visa-check" | "saved" | "settings";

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

/** Which sidebar item a URL belongs to. */
export function sectionFor(pathname: string): AppSection | undefined {
  if (pathname.startsWith("/trips/new")) return "trip-plan";
  if (pathname === "/trips" || pathname.startsWith("/trips/")) return "trips";
  if (pathname.startsWith("/visa-check")) return "visa-check";
  if (pathname.startsWith("/saved")) return "saved";
  if (pathname.startsWith("/settings")) return "settings";
  return undefined;
}

/**
 * Sidebar links. Lives in the shared app layout, so it stays mounted between pages; the
 * highlighted item follows the URL.
 */
export function SideNav({ active }: { active?: AppSection | null }) {
  const pathname = usePathname();
  const current = active === null ? undefined : (active ?? sectionFor(pathname));
  return (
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
        const isActive = item.id === current;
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
                ? { background: "var(--accent-soft)", color: "var(--accent)", fontWeight: 600 }
                : { color: "var(--text)" }),
            }}
          >
            {item.icon}
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

const SECTIONS = [
  ["/trips", "Trips"],
  ["/feed", "Following"],
  ["/saved", "Saved"],
] as const;

/** "Trips · Following · Saved" in the top bar, with the current one in bold. */
export function SectionNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Sections" style={{ display: "flex", gap: 28, fontSize: 13, flexGrow: 1 }}>
      {SECTIONS.map(([href, label]) => {
        const on = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={on ? "page" : undefined}
            style={on ? { color: "var(--ink)", fontWeight: 600 } : { color: "var(--text)" }}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
