"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMe } from "@/features/auth";
import { useIsClient } from "@/shared/lib/hooks";
import { UserAvatarLink } from "./UserAvatarLink";

const iconLink = {
  width: 40,
  height: 40,
  borderRadius: 8,
  color: "var(--ink)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
} as const;

/**
 * Right side of the top bar. Signed in: notifications + account menu. Guests (pages open to
 * everyone, like the visa check): Log in and Sign up, returning to this page afterwards.
 */
export function HeaderAccount() {
  const me = useMe();
  const pathname = usePathname();

  // the first client render must match the server one (no user yet), even if another part
  // of the page already fetched the user
  const hydrated = useIsClient();
  if (!hydrated || me.isPending) {
    // keep the space so the bar doesn't jump when the answer comes back
    return <span aria-hidden="true" style={{ width: 90, height: 40 }} />;
  }

  if (!me.data) {
    const next = encodeURIComponent(pathname);
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Link
          href={`/login?next=${next}`}
          style={{
            height: 36,
            padding: "0 14px",
            display: "flex",
            alignItems: "center",
            fontSize: 13,
            fontWeight: 600,
            color: "var(--ink)",
            borderRadius: 999,
          }}
        >
          Log in
        </Link>
        <Link
          href="/register"
          style={{
            height: 36,
            padding: "0 16px",
            display: "flex",
            alignItems: "center",
            fontSize: 13,
            fontWeight: 600,
            color: "#fff",
            background: "var(--accent)",
            borderRadius: 999,
          }}
        >
          Sign up
        </Link>
      </div>
    );
  }

  return (
    <>
      <Link href="/notifications" aria-label="Notifications" style={iconLink}>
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
    </>
  );
}
