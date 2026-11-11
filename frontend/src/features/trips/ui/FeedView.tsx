"use client";

import Link from "next/link";
import { SearchIcon, UsersIcon } from "@/shared/ui/icons";
import { AlertIcon, Bone, SkeletonGroup, StatusScreen } from "@/shared/ui/states";
import { useFeed } from "../api/trips";
import { TripCard } from "./TripCards";
import styles from "./trips.module.css";

/** Board Feed: trips shared by travellers you follow. */
export function FeedView() {
  const feed = useFeed();

  const head = (
    <div className={styles.headText}>
      <h1 className={styles.h1}>Following</h1>
      <p className={styles.lead}>Trips shared by travellers you follow.</p>
    </div>
  );

  if (feed.isPending) {
    return (
      <div className={styles.page}>
        {head}
        <SkeletonGroup label="Loading trips…">
          <div className={styles.grid}>
            {[0, 1, 2].map((i) => (
              <div key={i} className={styles.card} style={{ overflow: "hidden" }}>
                <Bone height={140} shape="block" />
                <div style={{ padding: 16 }}>
                  <Bone width="60%" height={12} />
                </div>
              </div>
            ))}
          </div>
        </SkeletonGroup>
      </div>
    );
  }
  if (feed.isError) {
    return (
      <div className={styles.page}>
        {head}
        <StatusScreen
          framed
          headingLevel={2}
          tone="danger"
          icon={<AlertIcon />}
          title="We couldn't load the feed"
          actions={[{ label: "Try again", onClick: () => void feed.refetch(), primary: true }]}
        >
          {feed.error.message}
        </StatusScreen>
      </div>
    );
  }
  if (feed.data.length === 0) {
    return (
      <div className={styles.page}>
        {head}
        <section className={`${styles.card} ${styles.empty}`}>
          <span className={styles.emptyIcon}>
            <UsersIcon size={26} />
          </span>
          <h2 className={styles.emptyTitle}>Nothing here yet</h2>
          <p className={styles.emptyText}>
            Follow other travellers to see the trips they share. Find people by name or @username.
          </p>
          <Link href="/search" className={styles.primary}>
            <SearchIcon size={15} /> Find travellers
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {head}
      <div className={styles.grid}>
        {feed.data.map(({ owner, trip }) => (
          <div key={trip.id} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <Link
              href={`/u/${owner.username}`}
              className={styles.metaLine}
              style={{ fontWeight: 600 }}
            >
              {owner.name} · @{owner.username}
            </Link>
            <TripCard trip={trip} href={`/u/${owner.username}/trips/${trip.id}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
