"use client";

import Link from "next/link";

import { forwardRef, useState, type ComponentProps } from "react";
import { toast } from "@/shared/lib/toast";
import type { Strength } from "../model/validation";

/* ---------------- icons used in the auth boards ---------------- */

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export const MailIcon = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" {...stroke}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </svg>
);
export const LockIcon = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" {...stroke}>
    <rect x="4" y="11" width="16" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);
export const UserIcon = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" {...stroke}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </svg>
);
export const InfoIcon = () => (
  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" {...stroke}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </svg>
);
export const ArrowRight = () => (
  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" {...stroke} strokeWidth={2.2}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

/* ---------------- Google / Apple ---------------- */

const socialStyle = {
  height: 42,
  boxSizing: "border-box",
  borderRadius: 6,
  border: "1px solid var(--control-border)",
  background: "var(--surface)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 10,
  font: "500 13px var(--font-inter), Inter, system-ui, sans-serif",
  color: "var(--ink)",
  cursor: "pointer",
  width: "100%",
} as const;

/**
 * Google and Apple sign-in. Google goes through the backend (it sends the browser to Google and
 * back, then signs the traveller in); Apple isn't connected yet, so it says so.
 */
export function SocialButtons({
  verb,
  next,
}: {
  verb: "Continue" | "Sign up";
  next?: string | null;
}) {
  const notYet = (provider: string) =>
    toast(`${provider} sign-in isn't available yet. Use your email for now.`);
  const google = `/api/auth/google/start${next ? `?${new URLSearchParams({ next })}` : ""}`;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {/* a plain link: the browser leaves for Google and comes back signed in */}
      <a href={google} style={{ ...socialStyle, textDecoration: "none" }}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
          <path
            fill="#4285F4"
            d="M22.5 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.8h3.6c2-1.9 3.2-4.7 3.2-8.1z"
          />
          <path
            fill="#34A853"
            d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.9A11 11 0 0 0 12 23z"
          />
          <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 10z" />
          <path
            fill="#EA4335"
            d="M12 5.4c1.6 0 3 .6 4.2 1.6l3.1-3.1A11 11 0 0 0 2.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4z"
          />
        </svg>
        <span>{verb} with Google</span>
      </a>
      <button type="button" style={socialStyle} onClick={() => notYet("Apple")}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
          <path
            fill="#000000"
            d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8s1.9.8 3.2.8c1.3 0 2.1-1.2 2.9-2.4.9-1.4 1.3-2.7 1.3-2.8 0 0-2.4-1-2.4-3.9zM14 5.5c.7-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.2 1.8-1 2.9 1.1.1 2.1-.5 2.8-1.3z"
          />
        </svg>
        <span>{verb} with Apple</span>
      </button>
      <p
        style={{
          margin: 0,
          fontSize: 12,
          lineHeight: 1.5,
          color: "var(--text-muted)",
          textAlign: "center",
        }}
      >
        By continuing with Google or Apple, you agree to the{" "}
        <Link href="/terms" style={{ color: "var(--accent)" }}>
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" style={{ color: "var(--accent)" }}>
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}

/** What went wrong when Google sent the traveller back (?oauth_error= on the login page). */
export function oauthErrorMessage(code: string | null): string | null {
  if (!code) return null;
  const messages: Record<string, string> = {
    cancelled: "You cancelled signing in with Google.",
    expired: "That sign-in took too long or started in another browser. Try again.",
    email_unverified:
      "Your Google account's email isn't verified, so we can't use it to sign you in.",
    provider_failed: "We couldn't finish signing in with Google. Try again in a moment.",
    unavailable: "Google sign-in isn't available right now. Use your email instead.",
  };
  return messages[code] ?? "Signing in with Google didn't work. Try again.";
}

export function OrDivider({ text }: { text: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        fontSize: 12,
        color: "var(--text-muted)",
      }}
    >
      <div style={{ flexGrow: 1, height: 1, background: "var(--border)" }} />
      <span>{text}</span>
      <div style={{ flexGrow: 1, height: 1, background: "var(--border)" }} />
    </div>
  );
}

/* ---------------- password strength meter ---------------- */

const BAR = {
  weak: "var(--strength-weak)",
  fair: "var(--strength-fair)",
  good: "var(--strength-good)",
};
const TEXT = {
  weak: "var(--field-error-text)",
  fair: "var(--status-required-text)",
  good: "var(--status-free-text)",
};

export function StrengthMeter({ strength }: { strength: Strength | null }) {
  if (!strength) return null;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div
        aria-hidden="true"
        style={{
          flexGrow: 1,
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          gap: 4,
        }}
      >
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            style={{
              height: 4,
              borderRadius: 999,
              background: i <= strength.bars ? BAR[strength.tone] : "var(--strength-track)",
              transition: "background-color 0.2s ease",
            }}
          />
        ))}
      </div>
      <span
        aria-live="polite"
        style={{ fontSize: 12, fontWeight: 600, color: TEXT[strength.tone] }}
      >
        <span className="sr-only">Password strength: </span>
        {strength.label}
      </span>
    </div>
  );
}

/* ---------------- 6-digit code ---------------- */

type CodeInputProps = Omit<ComponentProps<"input">, "value" | "onChange"> & {
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
};

/**
 * One real input (so paste, autofill from SMS/email and screen readers all work),
 * drawn as six boxes like the Verify email board.
 */
export const CodeInput = forwardRef<HTMLInputElement, CodeInputProps>(function CodeInput(
  { value, onChange, invalid, onFocus, onBlur, ...props },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const digits = value.replace(/\D/g, "").slice(0, 6);
  const active = Math.min(digits.length, 5);
  return (
    <div style={{ position: "relative" }}>
      <div aria-hidden="true" style={{ display: "flex", gap: 8, justifyContent: "space-between" }}>
        {Array.from({ length: 6 }, (_, i) => {
          const isActive = focused && i === active;
          return (
            <span
              key={i}
              style={{
                width: 44,
                height: 52,
                boxSizing: "border-box",
                borderRadius: 8,
                border: isActive
                  ? "2px solid var(--accent)"
                  : `1px solid ${invalid ? "var(--field-error-border)" : "var(--control-border)"}`,
                background: invalid
                  ? "var(--field-error-bg)"
                  : digits[i]
                    ? "var(--input-bg)"
                    : "var(--surface)",
                fontSize: 20,
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--ink)",
              }}
            >
              {digits[i] ?? ""}
            </span>
          );
        })}
      </div>
      <input
        ref={ref}
        {...props}
        value={digits}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          opacity: 0,
          border: 0,
          padding: 0,
          cursor: "text",
          fontSize: 16, // stops iOS zooming in
        }}
      />
    </div>
  );
});

/* ---------------- development helper ---------------- */

/**
 * Development only: emails aren't delivered yet, they land in the dev inbox (/dev/mail).
 * Renders nothing in production builds.
 */
export function DevInboxHint({ what }: { what: string }) {
  if (process.env.NODE_ENV !== "development") return null;
  return (
    <a
      href="/dev/mail"
      target="_blank"
      rel="noreferrer"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "10px 12px",
        border: "1px dashed var(--strength-fair)",
        borderRadius: 8,
        background: "var(--status-required-bg)",
        fontSize: 12,
        lineHeight: 1.45,
        color: "var(--status-required-text)",
      }}
    >
      <span style={{ fontWeight: 700 }}>Dev</span>
      <span>Emails aren&apos;t sent in development. Open the dev inbox to see {what} →</span>
    </a>
  );
}
