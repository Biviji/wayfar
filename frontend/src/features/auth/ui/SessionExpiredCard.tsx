"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { useStoredString } from "@/shared/lib/hooks";
import { CardHeading, CardIcon, InfoCard, NoteBox } from "@/shared/ui/FormCard";
import { forgetLastUser, LAST_USER_KEY, parseLastUser } from "../api/auth";
import { safeNext } from "../model/routing";

/** Shown when the session cookie has expired (the app's proxy sends people here). */
export function SessionExpiredCard() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const raw = useStoredString("local", LAST_USER_KEY);
  const last = useMemo(() => parseLastUser(raw), [raw]);

  const loginHref = (email?: string) => {
    const q = new URLSearchParams();
    if (email) q.set("email", email);
    if (next) q.set("next", next);
    const s = q.toString();
    return s ? `/login?${s}` : "/login";
  };

  return (
    <InfoCard maxWidth={420} gap={22}>
      <CardIcon tone="warning">
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      </CardIcon>
      <CardHeading title="Your session has expired">
        For your security, we logged you out after a long time without activity. Your trips and
        documents are safe.
      </CardHeading>
      {last ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "12px 14px",
            border: "1px solid var(--border)",
            borderRadius: 10,
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 36,
              height: 36,
              borderRadius: "50%",
              background: "#EEF2F7",
              border: "1px solid var(--control-border)",
              fontSize: 13,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {last.name.charAt(0).toUpperCase()}
          </span>
          <div
            style={{ flexGrow: 1, display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}
          >
            <span style={{ fontSize: 13, fontWeight: 600 }}>{last.name}</span>
            <span
              style={{
                fontSize: 12,
                color: "var(--text)",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {last.email}
            </span>
          </div>
        </div>
      ) : null}
      <Link
        href={loginHref(last?.email)}
        style={{
          height: 44,
          borderRadius: 999,
          background: "var(--accent)",
          color: "#fff",
          fontSize: 13,
          fontWeight: 600,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        Log in again
      </Link>
      {last ? (
        <button
          type="button"
          onClick={() => {
            forgetLastUser();
            router.push(loginHref());
          }}
          style={{
            alignSelf: "center",
            border: 0,
            padding: 0,
            background: "none",
            font: "600 12px var(--font-inter), Inter, system-ui, sans-serif",
            color: "var(--text)",
            cursor: "pointer",
          }}
        >
          Use a different account
        </button>
      ) : null}
      <NoteBox
        tone="blue"
        icon={
          <svg
            aria-hidden="true"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2 9a15 15 0 0 1 6-3.6M22 9a15 15 0 0 0-9-4M5 12.5a10 10 0 0 1 3.5-2.2M19 12.5a10 10 0 0 0-3-1.9M8.5 16a5 5 0 0 1 7 0M3 3l18 18" />
            <circle cx="12" cy="19.5" r=".8" />
          </svg>
        }
      >
        Travelling without internet? Trips you saved for offline still open on this device.
      </NoteBox>
    </InfoCard>
  );
}
