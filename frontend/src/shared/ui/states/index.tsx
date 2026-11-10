"use client";

import Link from "next/link";
import { useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import styles from "./states.module.css";

/* ---------------- skeleton ---------------- */

/** Grey shimmering placeholder while content loads. Decorative: wrap groups in <SkeletonGroup>. */
export function Bone({
  width = "100%",
  height = 12,
  shape = "pill",
  style,
}: {
  width?: CSSProperties["width"];
  height?: CSSProperties["height"];
  shape?: "pill" | "box" | "block";
  style?: CSSProperties;
}) {
  return <span className={styles.bone} data-shape={shape} style={{ width, height, ...style }} />;
}

/** Announces loading once to screen readers and hides the placeholders themselves. */
export function SkeletonGroup({
  label = "Loading…",
  children,
  style,
}: {
  label?: string;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div role="status" aria-label={label} aria-busy="true" style={style}>
      <div aria-hidden="true" style={{ display: "contents" }}>
        {children}
      </div>
    </div>
  );
}

/** Centred spinner for a whole page (root loading). */
export function PageLoading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className={styles.pageLoading} role="status" aria-live="polite">
      <span className={styles.spinner} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

/* ---------------- status screen ---------------- */

export interface StatusAction {
  label: string;
  href?: string;
  onClick?: () => void;
  icon?: ReactNode;
  primary?: boolean;
}

interface StatusScreenProps {
  icon: ReactNode;
  /** "accent": big round illustration (404). "danger": small red badge (errors). */
  tone?: "accent" | "danger";
  /** Small "?" bubble on the illustration (404). */
  bubble?: ReactNode;
  eyebrow?: string;
  title: string;
  children?: ReactNode;
  actions?: StatusAction[];
  /** "Error code: NETWORK_TIMEOUT" */
  code?: string;
  /** Inside a white card (network error in a page) instead of the whole content area. */
  framed?: boolean;
  /** h1 for full pages, h2 inside a page that has its own title. */
  headingLevel?: 1 | 2;
}

/** Boards NotFound / NetworkError: icon, title, explanation and a way forward. */
export function StatusScreen({
  icon,
  tone = "accent",
  bubble,
  eyebrow,
  title,
  children,
  actions = [],
  code,
  framed,
  headingLevel = 1,
}: StatusScreenProps) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <section className={styles.status} data-framed={framed || undefined}>
      <div className={styles.art} data-tone={tone} aria-hidden="true">
        {icon}
        {bubble ? <span className={styles.bubble}>{bubble}</span> : null}
      </div>
      {eyebrow ? <span className={styles.eyebrow}>{eyebrow}</span> : null}
      <Heading className={styles.title}>{title}</Heading>
      {children ? <p className={styles.text}>{children}</p> : null}
      {actions.length ? (
        <div className={styles.actions}>
          {actions.map((a) => {
            const cls = a.primary ? styles.primary : styles.secondary;
            const content = (
              <>
                {a.icon}
                {a.label}
              </>
            );
            return a.href ? (
              <Link key={a.label} href={a.href} className={cls}>
                {content}
              </Link>
            ) : (
              <button key={a.label} type="button" className={cls} onClick={a.onClick}>
                {content}
              </button>
            );
          })}
        </div>
      ) : null}
      {code ? <p className={styles.code}>Error code: {code}</p> : null}
    </section>
  );
}

/* ---------------- offline ---------------- */

function subscribeOnline(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/** True while the browser reports no connection (always false on the server). */
export function useOffline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => !navigator.onLine,
    () => false,
  );
}

/** Board Offline: dark bar shown while the connection is lost. Hides itself when it is back. */
export function OfflineBanner() {
  const offline = useOffline();
  if (!offline) return null;
  return (
    <div className={styles.offline} role="status" aria-live="polite">
      <WifiOffIcon />
      <div>
        <strong>You&apos;re offline</strong>
        <span>
          Pages you already opened still show. Changes can&apos;t be saved until you reconnect; the
          latest data loads again by itself when you&apos;re back.
        </span>
      </div>
    </div>
  );
}

/* ---------------- icons used by the states ---------------- */

const svg = (size: number, children: ReactNode, strokeWidth = 1.8) => (
  <svg
    aria-hidden="true"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ flexShrink: 0 }}
  >
    {children}
  </svg>
);

export const MapIcon = ({ size = 44 }: { size?: number }) =>
  svg(
    size,
    <>
      <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" />
      <path d="M9 4v14M15 6v14" />
    </>,
    1.6,
  );

export const WifiOffIcon = ({ size = 22 }: { size?: number }) =>
  svg(
    size,
    <>
      <path d="m2 2 20 20" />
      <path d="M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5.2-2.8M19 13a10 10 0 0 0-2.3-1.6M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8A15 15 0 0 0 11 5" />
      <path d="M12 20h.01" />
    </>,
  );

export const AlertIcon = ({ size = 24 }: { size?: number }) =>
  svg(
    size,
    <>
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      <path d="M12 9v4M12 17h.01" />
    </>,
  );

export const RefreshIcon = ({ size = 16 }: { size?: number }) =>
  svg(
    size,
    <>
      <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12a9 9 0 0 1 15.5-6.2L21 8" />
      <path d="M21 3v5h-5M3 21v-5h5" />
    </>,
  );
