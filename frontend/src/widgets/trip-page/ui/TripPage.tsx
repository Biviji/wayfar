"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { DocumentsView } from "@/features/documents";
import { ScheduleView, useBookings, usePlanItems } from "@/features/itinerary";
import { JournalView, type PlanDay } from "@/features/journal";
import { useProfile } from "@/features/profile";
import { EntryRequirementsPanel, TripHeader, useTrip, type Trip } from "@/features/trips";
import { ApiError } from "@/shared/api/client";
import { ArrowLeftIcon } from "@/shared/ui/icons";
import { SlidingIndicator } from "@/shared/ui/SlidingIndicator";
import { AlertIcon, MapIcon, Skeleton, SkeletonGroup, StatusScreen } from "@/shared/ui/states";
import styles from "./tripPage.module.css";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * wayfar trip-pages: one of your trips, with its header once and the Schedule · Documents ·
 * Journal tabs under it (each tab is its own address). Rendered by the trip's layout, so
 * switching tabs keeps the header.
 */
export function TripPageShell({ tripId, children }: { tripId: string; children: ReactNode }) {
  const trip = useTrip(tripId);
  const items = usePlanItems(tripId);
  const bookings = useBookings(tripId);
  const me = useProfile("me");
  const pathname = usePathname();
  const panel = useRef<HTMLDivElement>(null);
  const shownTab = useRef<TabKey | null>(null);
  // the tab you just clicked shows as active straight away, before the address changes
  const [clicked, setClicked] = useState<{ href: string; from: string } | null>(null);
  // any address change (the click landing, Back, a link) ends the optimistic state
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setClicked(null);
  }
  const active = clicked && clicked.from === pathname ? clicked.href : pathname;

  // The three tabs render here, not from their routes: the clicked tab shows at once (no
  // empty frame while its route loads), and a tab you opened before stays mounted, hidden.
  // The address still changes, so links, Back and reloads land on the right tab.
  const current = tabOf(tripId, active);
  const [opened, setOpened] = useState<TabKey[]>([]);
  if (current && !opened.includes(current)) setOpened([...opened, current]);

  // switching tabs: the new tab eases in, like the My trips tabs
  useEffect(() => {
    if (shownTab.current === current) return;
    shownTab.current = current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    panel.current?.animate(
      [
        { opacity: 0, transform: "translate3d(0, 8px, 0)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }, [current]);

  // the tab's own content always renders (it shows its own loading), so Next.js can prepare
  // it ahead and switching tabs is instant
  if (trip.isPending) {
    return (
      <div className={styles.page}>
        <SkeletonGroup
          label="Loading your trip…"
          style={{ display: "flex", flexDirection: "column", gap: 14 }}
        >
          <Skeleton w={80} h={12} />
          <Skeleton h={230} r={14} />
          <Skeleton w="min(420px, 80%)" h={22} r={999} />
          <Skeleton w="min(360px, 70%)" h={14} />
        </SkeletonGroup>
        <div>{children}</div>
      </div>
    );
  }
  if (trip.isError) {
    const missing = trip.error instanceof ApiError && trip.error.status === 404;
    return (
      <StatusScreen
        framed
        tone={missing ? "accent" : "danger"}
        icon={missing ? <MapIcon /> : <AlertIcon />}
        eyebrow={missing ? "Error 404" : undefined}
        title={missing ? "We couldn't find this trip" : "We couldn't load this trip"}
        actions={[
          { label: "Go to my trips", href: "/trips", primary: true },
          ...(missing ? [] : [{ label: "Try again", onClick: () => void trip.refetch() }]),
        ]}
      >
        {missing ? "It may have been deleted, or the link is wrong." : trip.error.message}
      </StatusScreen>
    );
  }

  const t = trip.data;
  const total = t.days ?? 0;
  const activities = items.data?.length ?? 0;
  const booked = bookings.data?.length ?? 0;

  const deleteLines = [
    total
      ? `The itinerary: ${plural(total, "day")}, ${activities} ${activities === 1 ? "activity" : "activities"}`
      : "The trip and its notes",
    ...(booked ? [`${plural(booked, "booking")} (flights, stays and tickets)`] : []),
  ];
  const shareUrl =
    me.data && typeof window !== "undefined"
      ? `${window.location.origin}/u/${me.data.username}/trips/${t.id}`
      : null;

  const base = `/trips/${t.id}`;
  const tabs = [
    { href: base, label: "Schedule" },
    { href: `${base}/documents`, label: "Documents" },
    { href: `${base}/journal`, label: "Journal" },
  ];

  return (
    <div className={styles.page}>
      <TripHeader
        trip={t}
        deleteLines={deleteLines}
        shareUrl={shareUrl}
        nav={
          <nav className={styles.tabs} aria-label="Trip sections">
            <SlidingIndicator variant="underline" />
            {tabs.map((tab) => (
              <Link
                key={tab.href}
                href={tab.href}
                className={styles.tab}
                aria-current={active === tab.href ? "page" : undefined}
                scroll={false}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // new tab
                  setClicked({ href: tab.href, from: pathname });
                }}
              >
                {tab.label}
              </Link>
            ))}
          </nav>
        }
      />
      <div ref={panel}>
        {current
          ? TABS.filter((k) => opened.includes(k) || k === current).map((k) => (
              <div key={k} hidden={k !== current}>
                {k === "schedule" ? (
                  <TripScheduleTab tripId={tripId} />
                ) : k === "documents" ? (
                  <DocumentsView tripId={tripId} />
                ) : (
                  <TripJournalTab tripId={tripId} />
                )}
              </div>
            ))
          : children}
      </div>
    </div>
  );
}

const TABS = ["schedule", "documents", "journal"] as const;
type TabKey = (typeof TABS)[number];

/** Which tab an address shows (null for anything else under the trip). */
function tabOf(tripId: string, path: string): TabKey | null {
  const base = `/trips/${tripId}`;
  if (path === base) return "schedule";
  if (path === `${base}/documents`) return "documents";
  if (path === `${base}/journal`) return "journal";
  return null;
}

/** The Schedule tab: the week calendar, or what's missing for one. */
export function TripScheduleTab({ tripId }: { tripId: string }) {
  const trip = useTrip(tripId);
  if (trip.isPending) return <Skeleton h={520} r={14} />;
  if (!trip.data) return null; // the shell shows the error
  return <Schedule trip={trip.data} />;
}

function Schedule({ trip }: { trip: Trip }) {
  if (!trip.start_date || !trip.end_date) {
    return (
      <StatusScreen
        framed
        headingLevel={2}
        icon={<MapIcon />}
        title="Add dates to see the schedule"
        actions={[{ label: "Add dates", href: `/trips/${trip.id}/edit`, primary: true }]}
      >
        The schedule shows your days week by week once the trip has dates.
      </StatusScreen>
    );
  }
  return <ScheduleView tripId={trip.id} start={trip.start_date} end={trip.end_date} />;
}

/** The Journal tab: a row per day, with the day's planned places as suggestions. */
export function TripJournalTab({ tripId }: { tripId: string }) {
  const trip = useTrip(tripId);
  const items = usePlanItems(tripId);
  const me = useProfile("me");
  if (trip.isPending || items.isPending) return <Skeleton h={520} r={14} />;
  if (!trip.data) return null; // the shell shows the error
  const t = trip.data;
  if (!t.start_date || !t.end_date) {
    return (
      <StatusScreen
        framed
        headingLevel={2}
        icon={<MapIcon />}
        title="Add dates to start the journal"
        actions={[{ label: "Add dates", href: `/trips/${t.id}/edit`, primary: true }]}
      >
        The journal has a page for each day of the trip once it has dates.
      </StatusScreen>
    );
  }
  // where you meant to go each day (getting there and sleeping aren't places to remember)
  const plan: Record<string, PlanDay> = {};
  for (const item of items.data ?? []) {
    if (item.category === "transport" || item.category === "stay") continue;
    const name = (item.place || item.title).split(",")[0].trim();
    if (!name) continue;
    const day = (plan[item.day] ??= { places: [] });
    if (!day.places.includes(name)) day.places.push(name);
  }
  return (
    <JournalView
      tripId={t.id}
      tripTitle={t.title}
      start={t.start_date}
      end={t.end_date}
      plan={plan}
      recapHref={me.data ? `/u/${me.data.username}/trips/${t.id}` : null}
      published={!!t.published_at}
    />
  );
}

/**
 * A trip's entry requirements: the visa rule for your passport with its source and the
 * "confirm with the embassy" / "border officials decide" lines (the header's visa chip opens it).
 */
export function TripEntryPage({ tripId }: { tripId: string }) {
  const trip = useTrip(tripId);
  if (trip.isPending) return <Skeleton h={320} r={14} />;
  if (trip.isError) {
    return (
      <StatusScreen
        framed
        tone="danger"
        icon={<AlertIcon />}
        title="We couldn't load this trip"
        actions={[{ label: "Go to my trips", href: "/trips", primary: true }]}
      >
        {trip.error.message}
      </StatusScreen>
    );
  }
  return (
    <div className={styles.page}>
      <Link href={`/trips/${tripId}`} className={styles.back}>
        <ArrowLeftIcon size={14} /> {trip.data.title}
      </Link>
      <EntryRequirementsPanel trip={trip.data} />
    </div>
  );
}
