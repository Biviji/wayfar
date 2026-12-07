"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  CalendarIcon,
  DocIcon,
  GlobeIcon,
  MapIcon,
  PlusIcon,
  SearchIcon,
  ShieldCheckIcon,
} from "@/shared/ui/icons";
import { AlertIcon as StateAlertIcon, Bone, SkeletonGroup, StatusScreen } from "@/shared/ui/states";
import { useTrips, type Trip } from "../api/trips";
import { TripCard, TripRow } from "./TripCards";
import { smoothly, useViewTransitionName } from "@/shared/lib/viewTransition";
import { SlidingIndicator } from "@/shared/ui/SlidingIndicator";
import styles from "./trips.module.css";

const TABS = [
  { id: "upcoming", label: "Upcoming" },
  { id: "finished", label: "Finished" },
  { id: "drafts", label: "Drafts" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const inTab = (trip: Trip, tab: Tab) =>
  tab === "upcoming"
    ? trip.state === "upcoming" || trip.state === "ongoing"
    : tab === "finished"
      ? trip.state === "past"
      : trip.state === "draft";

/** Boards Trips / TripsEmpty / TripsLoading: the signed-in traveller's own trips. */
export function MyTripsView() {
  const trips = useTrips();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const fromUrl: Tab = TABS.some((t) => t.id === params.get("tab"))
    ? (params.get("tab") as Tab)
    : "upcoming";
  // the tab switches at once (smoothly); the address follows. Back/forward update it too.
  const [tab, setTab] = useState<Tab>(fromUrl);
  const [seenUrl, setSeenUrl] = useState(fromUrl);
  if (seenUrl !== fromUrl) {
    setSeenUrl(fromUrl);
    setTab(fromUrl);
  }
  const panelVt = useViewTransitionName("panel");
  const [query, setQuery] = useState("");

  const head = (
    <div className={styles.head}>
      <div className={styles.headText}>
        <h1 className={styles.h1}>My trips</h1>
        <p className={styles.lead}>
          All your trips in one place: upcoming, finished and still being planned.
        </p>
      </div>
      {/* new trips start from the "Plan a new trip" card at the end of the list */}
    </div>
  );

  if (trips.isPending) {
    return (
      <div className={styles.page}>
        {head}
        <SkeletonGroup label="Loading your trips…">
          <div className={styles.grid}>
            {[0, 1, 2].map((i) => (
              <div key={i} className={styles.card} style={{ overflow: "hidden" }}>
                <Bone height={140} shape="block" />
                <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
                  <Bone width="55%" height={14} />
                  <Bone width="75%" height={8} />
                  <Bone width="40%" height={8} />
                </div>
              </div>
            ))}
          </div>
        </SkeletonGroup>
      </div>
    );
  }
  if (trips.isError) {
    return (
      <div className={styles.page}>
        {head}
        <StatusScreen
          framed
          headingLevel={2}
          tone="danger"
          icon={<StateAlertIcon />}
          title="We couldn't load your trips"
          actions={[{ label: "Try again", onClick: () => void trips.refetch(), primary: true }]}
        >
          {trips.error.message}
        </StatusScreen>
      </div>
    );
  }

  const all = trips.data;
  if (all.length === 0) {
    return (
      <div className={styles.page}>
        {head}
        <EmptyTrips />
      </div>
    );
  }

  const needle = query.trim().toLowerCase();
  const matches = (t: Trip) =>
    !needle ||
    t.title.toLowerCase().includes(needle) ||
    t.destination_name.toLowerCase().includes(needle);
  const counts = Object.fromEntries(
    TABS.map((t) => [t.id, all.filter((trip) => inTab(trip, t.id)).length]),
  ) as Record<Tab, number>;
  const shown = all.filter((t) => inTab(t, tab) && matches(t));
  const pastPreview = tab === "upcoming" ? all.filter((t) => t.state === "past" && matches(t)) : [];

  const select = (next: Tab) => {
    if (next === tab) return;
    smoothly(() => setTab(next));
    const p = new URLSearchParams(params);
    if (next === "upcoming") p.delete("tab");
    else p.set("tab", next);
    router.replace(p.size ? `${pathname}?${p}` : pathname, { scroll: false });
  };

  return (
    <div className={styles.page}>
      {head}
      <div className={styles.bar}>
        <div className={styles.tabs} role="tablist" aria-label="Trips">
          <SlidingIndicator variant="underline" />
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls="trips-panel"
              className={styles.tab}
              onClick={() => select(t.id)}
            >
              {t.label} <span className={styles.count}>{counts[t.id]}</span>
            </button>
          ))}
        </div>
        <label className={styles.search}>
          <SearchIcon size={15} />
          <span className="sr-only">Search trips</span>
          <input
            type="search"
            placeholder="Search trips"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>

      <div id="trips-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} {...panelVt}>
        {tab === "finished" ? (
          shown.length ? (
            <ul className={`${styles.card} ${styles.rows}`}>
              {shown.map((t) => (
                <TripRow key={t.id} trip={t} href={tripHref(t)} />
              ))}
            </ul>
          ) : (
            <NothingHere tab={tab} query={needle} />
          )
        ) : (
          <div className={styles.grid}>
            {shown.map((t) => (
              <TripCard key={t.id} trip={t} href={tripHref(t)} />
            ))}
            {needle && shown.length === 0 ? (
              <NothingHere tab={tab} query={needle} />
            ) : (
              <Link href="/trips/new" className={styles.newCard}>
                <span className={styles.newIcon}>
                  <PlusIcon size={18} />
                </span>
                <span className={styles.newTitle}>Plan a new trip</span>
                <span>Pick a destination and dates. We&apos;ll check visas for you.</span>
              </Link>
            )}
          </div>
        )}
      </div>

      {pastPreview.length ? (
        <section
          aria-labelledby="past-title"
          style={{ display: "flex", flexDirection: "column", gap: 12 }}
        >
          <h2 id="past-title" className={styles.h2}>
            Finished trips
          </h2>
          <ul className={`${styles.card} ${styles.rows}`}>
            {pastPreview.slice(0, 5).map((t) => (
              <TripRow key={t.id} trip={t} href={tripHref(t)} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function NothingHere({ tab, query }: { tab: Tab; query: string }) {
  return (
    <p className={styles.muted} style={{ padding: "24px 0" }}>
      {query
        ? `No trips match “${query}”.`
        : tab === "finished"
          ? "Trips you've finished will show up here."
          : "No drafts. Trips you're still planning show up here until you save them."}
    </p>
  );
}

/** Board TripsEmpty. */
function EmptyTrips() {
  return (
    <>
      <section className={`${styles.card} ${styles.empty}`} aria-labelledby="no-trips">
        <span className={styles.emptyIcon}>
          <MapIcon size={28} />
        </span>
        <h2 id="no-trips" className={styles.emptyTitle}>
          No trips yet
        </h2>
        <p className={styles.emptyText}>
          Create your first trip and we&apos;ll show the visa rules for your passport, then help you
          plan every day.
        </p>
        <Link href="/trips/new" className={styles.primary}>
          <PlusIcon size={16} /> Plan your first trip
        </Link>
      </section>
      <section
        aria-labelledby="how-title"
        style={{ display: "flex", flexDirection: "column", gap: 12 }}
      >
        <h2 id="how-title" className={styles.h2}>
          How Wayfar works
        </h2>
        <div className={styles.how}>
          {[
            {
              icon: <ShieldCheckIcon size={16} />,
              bg: "var(--accent-soft)",
              fg: "var(--accent)",
              title: "1. Check entry rules",
              text: "See if you need a visa for your passport, and for how long you can stay.",
            },
            {
              icon: <DocIcon size={16} />,
              bg: "var(--status-evisa-bg)",
              fg: "var(--status-evisa-text)",
              title: "2. Keep bookings together",
              text: "Flights, hotels, tickets and documents in one trip instead of five apps.",
            },
            {
              icon: <CalendarIcon size={16} />,
              bg: "var(--status-free-bg)",
              fg: "var(--status-free-text)",
              title: "3. Plan each day",
              text: "Build a day-by-day plan and share it with companions.",
            },
          ].map((c) => (
            <div key={c.title} className={`${styles.card} ${styles.howCard}`}>
              <span className={styles.howIcon} style={{ background: c.bg, color: c.fg }}>
                {c.icon}
              </span>
              <h3>{c.title}</h3>
              <p>{c.text}</p>
            </div>
          ))}
        </div>
      </section>
      <p className={styles.banner}>
        <GlobeIcon size={16} />
        <span>Not sure where to go? See where you can travel with your passport.</span>
        <Link href="/visa-check" className={styles.secondary}>
          Check destinations
        </Link>
      </p>
    </>
  );
}

/** A finished trip of your own opens on its journal; any other trip on its schedule. */
function tripHref(t: Trip): string {
  const base = `/trips/${t.id}`;
  return t.state === "past" && t.role === "owner" ? `${base}/journal` : base;
}
