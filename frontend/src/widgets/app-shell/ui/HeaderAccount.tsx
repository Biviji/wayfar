"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMe } from "@/features/auth";
import { NotificationsBell } from "@/features/profile";
import { useIsClient } from "@/shared/lib/hooks";
import { UserAvatarLink } from "./UserAvatarLink";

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
      <NotificationsBell account={me.data.id} />
      <UserAvatarLink />
    </>
  );
}
