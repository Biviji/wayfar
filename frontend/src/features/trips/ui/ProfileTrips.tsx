"use client";

import Link from "next/link";
import { LockIcon, MapIcon, PlusIcon } from "@/shared/ui/icons";
import { Bone, SkeletonGroup } from "@/shared/ui/states";
import { useProfileTrips } from "../api/trips";
import { TripCard } from "./TripCards";
import styles from "./trips.module.css";

/**
 * Trips tab on a profile (boards PublicProfile / OtherProfile). Shows only what the viewer may
 * see; followers-only trips are counted, never shown, to people who don't follow.
 */
export function ProfileTrips({
  username,
  isMine,
  firstName,
  country = null,
  allHref,
}: {
  username: string;
  isMine: boolean;
  firstName: string;
  /** Only the trips to this country (from the Countries tab). */
  country?: string | null;
  allHref?: string;
}) {
  const trips = useProfileTrips(username);

  if (trips.isPending) {
    return (
      <SkeletonGroup label="Loading trips…">
        <div className={styles.grid}>
          {[0, 1].map((i) => (
            <div key={i} className={styles.card} style={{ overflow: "hidden" }}>
              <Bone height={140} shape="block" />
              <div style={{ padding: 16 }}>
                <Bone width="60%" height={12} />
              </div>
            </div>
          ))}
        </div>
      </SkeletonGroup>
    );
  }
  if (trips.isError) {
    return <p className={styles.muted}>{trips.error.message}</p>;
  }

  const { hidden } = trips.data;
  // every trip this viewer may see, ahead and finished (a finished one opens its recap), so
  // the list matches the profile's trip count
  const all = trips.data.items;
  const items = country ? all.filter((t) => t.destination === country) : all;
  const countryName = all.find((t) => t.destination === country)?.destination_name ?? country;
  const href = (id: string) => (isMine ? `/trips/${id}` : `/u/${username}/trips/${id}`);
  // one grid of cards: the trips ahead first, then the finished ones (marked "Completed")
  const ordered = [
    ...items.filter((t) => t.state !== "past"),
    ...items.filter((t) => t.state === "past"),
  ];

  const filter =
    country && allHref ? (
      <div className={styles.filterBar}>
        <span>
          Trips to <strong>{countryName}</strong> · {items.length}
        </span>
        <Link href={allHref} className={styles.filterClear} scroll={false}>
          Show all trips
        </Link>
      </div>
    ) : null;

  if (country && items.length === 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {filter}
        <p className={styles.muted}>No trips to {countryName} that you can see.</p>
      </div>
    );
  }

  if (items.length === 0 && hidden === 0) {
    return (
      <section className={`${styles.card} ${styles.empty}`} style={{ padding: "40px 24px" }}>
        <span className={styles.emptyIcon} style={{ width: 48, height: 48 }}>
          <MapIcon size={20} />
        </span>
        <h2 className={styles.h2}>
          {isMine ? "No trips to show yet" : `${firstName} hasn't shared any trips yet`}
        </h2>
        <p className={styles.emptyText} style={{ fontSize: 13 }}>
          {isMine
            ? "Trips you make public or share with followers appear here. Private trips stay visible only to you."
            : "Public trips and trips shared with followers will appear here."}
        </p>
        {isMine ? (
          <Link href="/trips/new" className={styles.secondary}>
            <PlusIcon /> Plan a trip
          </Link>
        ) : null}
      </section>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {filter}
      {ordered.length ? (
        <div className={styles.grid}>
          {ordered.map((t) => (
            <TripCard key={t.id} trip={t} href={href(t.id)} />
          ))}
        </div>
      ) : null}
      {hidden > 0 && !country ? (
        <p className={styles.locked}>
          <LockIcon />
          <span>
            <strong>
              {hidden} more {hidden === 1 ? "trip" : "trips"} for followers
            </strong>
            Follow {firstName} to see trips shared with followers only.
          </span>
        </p>
      ) : null}
    </div>
  );
}
