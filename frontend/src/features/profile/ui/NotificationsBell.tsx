"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useStoredString, writeStored } from "@/shared/lib/hooks";
import { BellIcon } from "@/shared/ui/icons";
import { Bone, SkeletonGroup } from "@/shared/ui/states";
import { usePeople, useProfile } from "../api/people";
import { Avatar, FollowButton } from "./PeopleParts";
import styles from "./notifications.module.css";

/** "3 days ago", "just now". */
export function ago(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** When this account last opened the panel (per account, this browser). */
const seenKey = (account: string) => `wayfar:notifications-seen:${account}`;

/**
 * The bell in the top bar and its drop-down panel. Real events so far: new followers. A count
 * on the bell shows what arrived since the panel was last opened; those rows stay highlighted
 * while the panel is open.
 */
export function NotificationsBell({ account }: { account: string }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  const me = useProfile("me");
  const followers = usePeople(me.data?.username, "followers", "");
  const items = followers.data?.pages.flatMap((p) => p.items) ?? [];

  const seenRaw = useStoredString("local", seenKey(account));
  const seen = seenRaw ? Number(seenRaw) : 0;
  // what was new when the panel opened stays highlighted until it closes
  const [newSince, setNewSince] = useState(0);
  const unread = items.filter((p) => p.since && Date.parse(p.since) > seen).length;

  function toggle() {
    if (open) return setOpen(false);
    setNewSince(seen);
    writeStored("local", seenKey(account), String(Date.now()));
    setOpen(true);
  }

  // close on navigation
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  // close on Esc (focus back to the bell) and on a click outside
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !button.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    panel.current?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <div className={styles.anchor}>
      <button
        ref={button}
        type="button"
        className={styles.bell}
        aria-label={unread ? `Notifications, ${unread} new` : "Notifications"}
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="dialog"
        data-open={open || undefined}
        onClick={toggle}
      >
        <BellIcon size={18} />
        {unread ? (
          <span className={styles.count} aria-hidden="true">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          ref={panel}
          id={panelId}
          role="dialog"
          aria-label="Notifications"
          tabIndex={-1}
          className={styles.panel}
        >
          <div className={styles.head}>
            <h2 className={styles.title}>Notifications</h2>
          </div>

          <div className={styles.body}>
            {me.isError || followers.isError ? (
              <div className={styles.state}>
                <p>We couldn&apos;t load notifications.</p>
                <button
                  type="button"
                  className={styles.link}
                  onClick={() => void (me.isError ? me.refetch() : followers.refetch())}
                >
                  Try again
                </button>
              </div>
            ) : me.isPending || followers.isPending ? (
              <SkeletonGroup label="Loading notifications…">
                {[0, 1, 2].map((i) => (
                  <div key={i} className={styles.row}>
                    <Bone width={36} height={36} />
                    <div className={styles.rowText} style={{ gap: 8 }}>
                      <Bone width="60%" height={10} />
                      <Bone width="25%" height={8} />
                    </div>
                  </div>
                ))}
              </SkeletonGroup>
            ) : items.length === 0 ? (
              <div className={styles.state}>
                <span className={styles.stateIcon}>
                  <BellIcon size={18} />
                </span>
                <p className={styles.stateTitle}>You&apos;re all caught up</p>
                <p>When travellers follow you, you&apos;ll see it here.</p>
                <Link href="/u/me" className={styles.link}>
                  Share your profile
                </Link>
              </div>
            ) : (
              <ul className={styles.list}>
                {items.slice(0, 8).map((p) => {
                  const isNew = !!p.since && Date.parse(p.since) > newSince;
                  return (
                    <li key={p.username} className={styles.row} data-new={isNew || undefined}>
                      <Avatar name={p.name} username={p.username} size={36} photo={p.avatar_url} />
                      <div className={styles.rowText}>
                        <span className={styles.rowLine}>
                          <Link href={`/u/${p.username}`} className={styles.name}>
                            {p.name}
                          </Link>{" "}
                          started following you
                        </span>
                        <span className={styles.meta}>
                          {isNew ? <span className={styles.newDot} aria-label="New" /> : null}
                          {p.since ? ago(p.since) : `@${p.username}`}
                        </span>
                      </div>
                      <FollowButton person={p} />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {items.length > 0 ? (
            <Link href="/u/me/followers" className={styles.footer}>
              View all followers
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
