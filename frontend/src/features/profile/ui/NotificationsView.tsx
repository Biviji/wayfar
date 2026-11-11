"use client";

import Link from "next/link";
import { BellIcon } from "@/shared/ui/icons";
import { AlertIcon, Bone, SkeletonGroup, StatusScreen } from "@/shared/ui/states";
import { usePeople, useProfile } from "../api/people";
import { Avatar, FollowButton } from "./PeopleParts";
import styles from "./people.module.css";

/** "3 days ago", "just now". */
function ago(iso: string, now = Date.now()): string {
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

/**
 * Boards Notifications / NotificationsEmpty. Real events so far: new followers.
 * Trip reminders and companion updates join when those features exist.
 */
export function NotificationsView() {
  const me = useProfile("me");
  const followers = usePeople(me.data?.username, "followers", "");

  const head = (
    <div>
      <h1 className={styles.title}>Notifications</h1>
      <p className={styles.bioEmpty} style={{ marginTop: 8, fontSize: 14, color: "var(--text)" }}>
        New followers and updates about your account.
      </p>
    </div>
  );

  if (me.isError || followers.isError) {
    return (
      <div className={styles.page}>
        {head}
        <StatusScreen
          framed
          headingLevel={2}
          tone="danger"
          icon={<AlertIcon />}
          title="We couldn't load notifications"
          actions={[
            {
              label: "Try again",
              onClick: () => void (me.isError ? me.refetch() : followers.refetch()),
              primary: true,
            },
          ]}
        >
          {(me.error ?? followers.error)?.message}
        </StatusScreen>
      </div>
    );
  }
  if (me.isPending || followers.isPending) {
    return (
      <div className={styles.page}>
        {head}
        <SkeletonGroup label="Loading notifications…">
          <div className={styles.card} style={{ maxWidth: 760 }}>
            {[0, 1, 2].map((i) => (
              <div key={i} className={styles.row}>
                <Bone width={40} height={40} />
                <div className={styles.rowText} style={{ gap: 8 }}>
                  <Bone width="45%" height={12} />
                  <Bone width="20%" height={8} />
                </div>
              </div>
            ))}
          </div>
        </SkeletonGroup>
      </div>
    );
  }

  const items = followers.data.pages.flatMap((p) => p.items);
  if (items.length === 0) {
    return (
      <div className={styles.page}>
        {head}
        <section className={styles.empty} style={{ maxWidth: 760, boxSizing: "border-box" }}>
          <span className={styles.emptyIcon}>
            <BellIcon size={20} />
          </span>
          <h2 className={styles.emptyTitle}>You&apos;re all caught up</h2>
          <p className={styles.emptyText}>
            When travellers follow you, you&apos;ll see it here.{" "}
            <Link href="/u/me" className={styles.link}>
              Share your profile
            </Link>
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {head}
      <ul className={`${styles.card} ${styles.list}`} aria-label="Notifications">
        {items.map((p) => (
          <li key={p.username} className={styles.row}>
            <Avatar name={p.name} username={p.username} size={40} />
            <div className={styles.rowText}>
              <span style={{ fontSize: 14, color: "var(--ink)" }}>
                <Link
                  href={`/u/${p.username}`}
                  className={styles.rowName}
                  style={{ display: "inline" }}
                >
                  {p.name}
                </Link>{" "}
                started following you
              </span>
              <span className={styles.rowMeta}>{p.since ? ago(p.since) : `@${p.username}`}</span>
            </div>
            <FollowButton person={p} />
          </li>
        ))}
      </ul>
      {followers.hasNextPage ? (
        <button
          type="button"
          className={styles.more}
          style={{ alignSelf: "flex-start" }}
          disabled={followers.isFetchingNextPage}
          onClick={() => void followers.fetchNextPage()}
        >
          {followers.isFetchingNextPage ? "Loading…" : "Show more"}
        </button>
      ) : null}
    </div>
  );
}
