"use client";

import Link from "next/link";
import { useMe } from "@/features/auth";
import { useProfile } from "@/features/profile";

/**
 * Avatar in the top bar. Clicking it opens the account menu (PrototypeRuntime listens for
 * `header a[href="/u/me"]` inside a .screen); without JavaScript it links to the profile.
 */
export function UserAvatarLink() {
  const user = useMe().data;
  const photo = useProfile("me").data?.avatar_url;
  const initial = user?.name.trim().charAt(0).toUpperCase() ?? "";
  return (
    <Link
      href="/u/me"
      aria-label={user ? `Account menu for ${user.name}` : "Account menu"}
      aria-haspopup="menu"
      aria-expanded="false"
      style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--ink)" }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 32,
          height: 32,
          borderRadius: "50%",
          border: "1px solid var(--control-border)",
          background: "#EEF2F7",
          fontSize: 12,
          fontWeight: 600,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- a small photo from our API
          <img
            src={`/api${photo}`}
            alt=""
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          initial
        )}
      </span>
      <svg
        aria-hidden="true"
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="var(--text-muted)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ flexShrink: 0 }}
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </Link>
  );
}
