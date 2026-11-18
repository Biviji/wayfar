"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "@/shared/lib/toast";
import { ArrowRightIcon, HeartIcon, PlusIcon, SearchIcon } from "@/shared/ui/icons";
import { AlertIcon, Bone, SkeletonGroup, StatusScreen } from "@/shared/ui/states";
import { useSavedDestinations, useToggleSaved, type SavedDestination } from "../api/saved";
import styles from "./saved.module.css";

const LABELS: Record<string, string> = {
  own_country: "Your country",
  free_movement: "Free movement",
  visa_free: "Visa-free",
  visa_on_arrival: "Visa on arrival",
  eta: "ETA",
  evisa: "e-Visa",
  visa_required: "Visa required",
  no_admission: "Entry not allowed",
};
const STAY = ["visa_free", "visa_on_arrival", "eta", "evisa"];

/** "Visa-free for you · 360 days", always marked when unconfirmed. */
function visaLine(d: SavedDestination): string {
  const v = d.visa;
  if (!v) return "Add your passport in Settings to see visa rules";
  if (!v.status) return "No visa data yet · confirm with the embassy";
  const stay = v.max_stay_days && STAY.includes(v.status) ? ` · ${v.max_stay_days} days` : "";
  return `${LABELS[v.status] ?? v.status} for you${stay}${v.verified ? "" : " (unconfirmed)"}`;
}

/** Boards Saved / SavedEmpty. Destinations for now; places come with the place catalogue. */
export function SavedView() {
  const saved = useSavedDestinations();
  const [query, setQuery] = useState("");

  const head = (
    <div className={styles.head}>
      <div className={styles.headText}>
        <h1 className={styles.h1}>Saved</h1>
        <p className={styles.lead}>Destinations you&apos;ve saved. Plan a trip to any of them.</p>
      </div>
      {saved.data?.length ? (
        <label className={styles.search}>
          <SearchIcon size={15} />
          <span className="sr-only">Search saved</span>
          <input
            type="search"
            placeholder="Search saved"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      ) : null}
    </div>
  );

  if (saved.isPending) {
    return (
      <div className={styles.page}>
        {head}
        <SkeletonGroup label="Loading saved…">
          <div className={styles.grid}>
            {[0, 1, 2].map((i) => (
              <div key={i} className={styles.card} style={{ overflow: "hidden" }}>
                <Bone height={120} shape="block" />
                <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
                  <Bone width="50%" height={12} />
                  <Bone width="70%" height={8} />
                </div>
              </div>
            ))}
          </div>
        </SkeletonGroup>
      </div>
    );
  }
  if (saved.isError) {
    return (
      <div className={styles.page}>
        {head}
        <StatusScreen
          framed
          headingLevel={2}
          tone="danger"
          icon={<AlertIcon />}
          title="We couldn't load your saved list"
          actions={[{ label: "Try again", onClick: () => void saved.refetch(), primary: true }]}
        >
          {saved.error.message}
        </StatusScreen>
      </div>
    );
  }

  if (saved.data.length === 0) {
    return (
      <div className={styles.page}>
        {head}
        <section className={`${styles.card} ${styles.empty}`} aria-labelledby="saved-empty">
          <span className={styles.emptyIcon}>
            <HeartIcon size={26} />
          </span>
          <h2 id="saved-empty" className={styles.emptyTitle}>
            Nothing saved yet
          </h2>
          <p className={styles.emptyText}>
            Check where you can go with your passport and tap the heart to save a destination for
            later.
          </p>
          <Link href="/visa-check" className={styles.primary}>
            Find destinations <ArrowRightIcon size={14} />
          </Link>
        </section>
      </div>
    );
  }

  const needle = query.trim().toLowerCase();
  const shown = saved.data.filter((d) => !needle || d.name.toLowerCase().includes(needle));
  return (
    <div className={styles.page}>
      {head}
      <div className={styles.tabs} role="presentation">
        <span className={styles.tab} aria-current="true">
          Destinations <span className={styles.count}>{saved.data.length}</span>
        </span>
      </div>
      {shown.length ? (
        <ul className={styles.grid}>
          {shown.map((d) => (
            <DestinationCard key={d.code} item={d} />
          ))}
        </ul>
      ) : (
        <p className={styles.muted}>No saved destinations match “{query.trim()}”.</p>
      )}
    </div>
  );
}

function DestinationCard({ item }: { item: SavedDestination }) {
  const toggle = useToggleSaved();
  return (
    <li className={`${styles.card} ${styles.item}`}>
      <div className={styles.cover}>
        {/* the flag fills the whole cover */}
        {/* eslint-disable-next-line @next/next/no-img-element -- static flag SVGs */}
        <img src={`/flags/${item.code.toUpperCase()}.svg`} alt="" className={styles.coverFlag} />
        <button
          type="button"
          className={styles.heart}
          aria-label={`Remove ${item.name} from saved`}
          aria-pressed="true"
          onClick={() =>
            toggle.mutate(
              { code: item.code, save: false },
              {
                onSuccess: () => toast(`${item.name} removed from saved`),
                onError: (e) => toast(e.message),
              },
            )
          }
        >
          <HeartIcon size={16} fill="currentColor" />
        </button>
      </div>
      <div className={styles.body}>
        <span className={styles.kind}>Destination</span>
        <Link href={`/visa-check?to=${item.code}`} className={styles.name}>
          {item.name}
        </Link>
        <span className={styles.meta}>{visaLine(item)}</span>
        {item.trip_id ? (
          <Link href={`/trips/${item.trip_id}`} className={styles.action}>
            Open your trip <ArrowRightIcon size={13} />
          </Link>
        ) : (
          <Link href={`/trips/new?to=${item.code}`} className={styles.action}>
            <PlusIcon size={13} /> Plan a trip
          </Link>
        )}
      </div>
    </li>
  );
}
