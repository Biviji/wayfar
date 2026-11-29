"use client";

import Link from "next/link";
import { CountryFlag } from "@/shared/ui/CountryFlag";
import { CalendarIcon, ChevronRightIcon, PinIcon, UsersIcon } from "@/shared/ui/icons";
import type { Trip } from "../api/trips";
import {
  countdown,
  tripCover,
  fitPill,
  formatMonth,
  formatRange,
  plural,
  VISIBILITY,
  visaPill,
} from "../model/format";
import styles from "./trips.module.css";

/** Upcoming / ongoing / draft trip as a card (board Trips). */
export function TripCard({ trip, href }: { trip: Trip; href: string }) {
  const visa = visaPill(trip.visa);
  const fit = fitPill(trip);
  const photo = tripCover(trip);
  const badge =
    trip.state === "ongoing"
      ? "Travelling now"
      : trip.state === "upcoming" && trip.start_date
        ? countdown(trip.start_date)
        : trip.state === "draft"
          ? "Draft"
          : "Completed";

  return (
    <article className={`${styles.card} ${styles.tripCard}`}>
      <div
        className={styles.cover}
        aria-hidden="true"
        data-photo={photo ? "" : undefined}
        style={
          photo
            ? { backgroundImage: `url(${photo.src})`, backgroundPosition: photo.focus }
            : undefined
        }
      >
        <span className={styles.badge}>{badge}</span>
        {photo ? (
          // the destination's photo; its flag stays as a small mark in the corner
          <span className={styles.coverFlag}>
            <CountryFlag code={trip.destination} width={22} />
          </span>
        ) : (
          <CountryFlag code={trip.destination} width={72} />
        )}
      </div>
      <div className={styles.cardBody}>
        <div className={styles.cardTitle}>
          <Link href={href}>{trip.title}</Link>
        </div>
        <span className={styles.metaLine}>
          <PinIcon size={14} /> {trip.destination_name}
        </span>
        <span className={styles.metaLine}>
          <CalendarIcon size={14} />
          {trip.start_date && trip.end_date
            ? `${formatRange(trip.start_date, trip.end_date)} · ${plural(trip.days ?? 0, "day")}`
            : "No dates yet"}
        </span>
        {trip.is_mine ? (
          <span className={styles.metaLine}>
            <UsersIcon size={14} />
            {trip.companions
              ? `You and ${plural(trip.companions, "companion")}`
              : "Just you"} · {VISIBILITY[trip.visibility].label}
          </span>
        ) : trip.role ? (
          <span className={styles.metaLine}>
            <UsersIcon size={14} /> Shared by {trip.owner_name ?? "a traveller"} ·{" "}
            {trip.role === "editor" ? "Can edit" : "Can view"}
          </span>
        ) : null}
        <div className={styles.pills}>
          {visa ? (
            <span className={styles.pill} data-tone={visa.tone}>
              {visa.text}
            </span>
          ) : null}
          {fit ? (
            <span className={styles.pill} data-tone={fit.tone}>
              {fit.text}
            </span>
          ) : null}
          {trip.state === "draft" ? (
            <span className={styles.pill} data-tone="warn">
              Add dates
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

/** Past trip as a list row. */
export function TripRow({ trip, href }: { trip: Trip; href: string }) {
  return (
    <li className={styles.row}>
      <span
        aria-hidden="true"
        style={{
          width: 36,
          height: 36,
          borderRadius: 8,
          background: "var(--accent-soft)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <CountryFlag code={trip.destination} width={20} />
      </span>
      <div className={styles.rowText}>
        <Link href={href}>{trip.title}</Link>
        <span>
          {trip.start_date && trip.end_date
            ? `${formatRange(trip.start_date, trip.end_date)} · ${plural(trip.days ?? 0, "day")}`
            : formatMonth(trip.created_at.slice(0, 10))}
          {" · "}
          {trip.destination_name}
        </span>
      </div>
      <span className={styles.pill} data-tone="neutral">
        Completed
      </span>
      <ChevronRightIcon size={16} style={{ color: "var(--text-muted)" }} />
    </li>
  );
}
