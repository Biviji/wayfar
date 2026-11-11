"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/shared/api/client";
import { formatDay } from "@/shared/lib/dates";
import { toast } from "@/shared/lib/toast";
import { CountryFlag } from "@/shared/ui/CountryFlag";
import { Dialog } from "@/shared/ui/Dialog";
import { SecondaryButton } from "@/shared/ui/form";
import {
  AlertIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  InfoIcon,
  MoreIcon,
  ShieldCheckIcon,
} from "@/shared/ui/icons";
import {
  AlertIcon as StateAlertIcon,
  Bone,
  MapIcon as StateMapIcon,
  SkeletonGroup,
  StatusScreen,
} from "@/shared/ui/states";
import { useDeleteTrip, useTrip, type Trip } from "../api/trips";
import {
  countdown,
  dayOfTrip,
  formatRange,
  plural,
  VISIBILITY,
  visaCheckHref,
  visaPill,
} from "../model/format";
import styles from "./trips.module.css";

const BORDER_NOTE = "Final entry decisions are made by border officials.";

/** Board Travel (trip overview), with the entry rule for the owner's own passport. */
export function TripView({ id, username }: { id: string; username?: string }) {
  const trip = useTrip(id, username);

  if (trip.isPending) {
    return (
      <SkeletonGroup
        label="Loading trip…"
        style={{ display: "flex", flexDirection: "column", gap: 20 }}
      >
        <Bone width={80} height={10} />
        <Bone width={280} height={24} />
        <div className={styles.card} style={{ height: 220 }} />
      </SkeletonGroup>
    );
  }
  if (trip.isError) {
    const missing = trip.error instanceof ApiError && trip.error.status === 404;
    return (
      <StatusScreen
        framed
        tone={missing ? "accent" : "danger"}
        icon={missing ? <StateMapIcon /> : <StateAlertIcon />}
        eyebrow={missing ? "Error 404" : undefined}
        title={missing ? "We couldn't find this trip" : "We couldn't load this trip"}
        actions={[
          username
            ? { label: "Back to profile", href: `/u/${username}`, primary: true }
            : { label: "Go to my trips", href: "/trips", primary: true },
          ...(missing ? [] : [{ label: "Try again", onClick: () => void trip.refetch() }]),
        ]}
      >
        {missing ? "It may have been deleted, or the link is wrong." : trip.error.message}
      </StatusScreen>
    );
  }

  const t = trip.data;
  if (!t.is_mine) {
    // someone else's trip: no passport, visa, notes or controls
    return (
      <div className={styles.page}>
        <Link href={`/u/${username}`} className={styles.back}>
          <ArrowLeftIcon size={14} /> @{username}
        </Link>
        <Hero trip={t} />
      </div>
    );
  }
  return (
    <div className={styles.page}>
      <Link href="/trips" className={styles.back}>
        <ArrowLeftIcon size={14} /> My trips
      </Link>

      <div className={styles.overview}>
        <div className={styles.mainCol}>
          <Hero trip={t} />
          <VisaPanel trip={t} />
          {t.notes ? (
            <section className={`${styles.card} ${styles.panel}`} aria-labelledby="trip-notes">
              <h2 id="trip-notes" className={styles.h2}>
                Notes
              </h2>
              <p className={styles.notes}>{t.notes}</p>
            </section>
          ) : null}
        </div>
        <div className={styles.sideCol}>
          <NextSteps trip={t} />
          <section className={`${styles.card} ${styles.panel}`} aria-labelledby="trip-seen">
            <h2 id="trip-seen" className={styles.h2}>
              Who can see it
            </h2>
            <p className={styles.muted} style={{ fontSize: 13, color: "var(--text)" }}>
              <strong style={{ color: "var(--ink)" }}>{VISIBILITY[t.visibility].label}</strong>
              {" · "}
              {VISIBILITY[t.visibility].hint}.
              {t.state === "draft" && t.visibility !== "private"
                ? " Drafts stay hidden until they have dates."
                : ""}
            </p>
            <Link href={`/trips/${t.id}/edit`} className={styles.link}>
              Change
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}

function Hero({ trip }: { trip: Trip }) {
  const sub =
    trip.start_date && trip.end_date
      ? formatRange(trip.start_date, trip.end_date)
      : "No dates yet: this trip is a draft";
  const when =
    trip.state === "upcoming" && trip.start_date
      ? countdown(trip.start_date)
      : trip.state === "ongoing"
        ? dayOfTrip(trip)
        : trip.state === "past"
          ? "Completed"
          : "Draft";

  return (
    <section className={`${styles.card} ${styles.hero}`} aria-labelledby="trip-title">
      <div className={styles.heroTop}>
        <CountryFlag code={trip.destination} width={56} />
        <div className={styles.heroText}>
          <h1 id="trip-title" className={styles.heroTitle}>
            {trip.title}
          </h1>
          <span className={styles.heroSub}>{sub}</span>
        </div>
        {trip.is_mine ? <TripMenu trip={trip} /> : null}
      </div>
      <dl className={styles.facts}>
        <div className={styles.fact}>
          <dt>Destination</dt>
          <dd>{trip.destination_name}</dd>
        </div>
        <div className={styles.fact}>
          <dt>Length</dt>
          <dd>{trip.days ? plural(trip.days, "day") : "Not set"}</dd>
        </div>
        <div className={styles.fact}>
          <dt>When</dt>
          <dd>{when}</dd>
        </div>
        {trip.is_mine ? (
          <div className={styles.fact}>
            <dt>Travellers</dt>
            <dd>Just you</dd>
          </div>
        ) : null}
      </dl>
    </section>
  );
}

/** Entry rule for the traveller's passport. Follows the visa honesty rules. */
function VisaPanel({ trip }: { trip: Trip }) {
  const visa = trip.visa;
  const pill = visaPill(visa);
  return (
    <section className={`${styles.card} ${styles.panel}`} aria-labelledby="trip-visa">
      <div className={styles.panelHead}>
        <h2 id="trip-visa" className={styles.h2}>
          Entry requirements
        </h2>
        <Link href={visaCheckHref(trip)} className={styles.link}>
          Full details <ArrowRightIcon size={12} />
        </Link>
      </div>
      {!visa ? (
        <p className={styles.muted} style={{ fontSize: 13 }}>
          Add your passport in{" "}
          <Link href="/settings" className={styles.link}>
            Settings
          </Link>{" "}
          to see the visa rules for this trip.
        </p>
      ) : (
        <>
          <div className={styles.visaLine}>
            <ShieldCheckIcon size={22} style={{ color: "var(--accent)" }} />
            <div className={styles.visaText}>
              <strong>{pill?.text}</strong>
              <span>
                For your passport ({visa.passport}) entering {trip.destination_name}
                {visa.fit === "fits" && trip.days && visa.max_stay_days
                  ? `. Your ${trip.days}-day trip fits within the ${visa.max_stay_days}-day limit.`
                  : visa.fit === "too_long" && visa.max_stay_days
                    ? `. Your ${trip.days}-day trip is longer than the ${visa.max_stay_days}-day limit.`
                    : "."}
              </span>
            </div>
          </div>
          {visa.fit === "too_long" ? (
            <p className={styles.warn} role="note">
              <AlertIcon size={16} />
              <span>
                Shorten the trip or check whether you can extend your stay before you book.
              </span>
            </p>
          ) : null}
          {!visa.status || !visa.verified ? (
            <p className={styles.warn} role="note">
              <InfoIcon size={16} />
              <span>
                <strong>Confirm with the embassy.</strong>{" "}
                {visa.status
                  ? "This rule hasn't been checked against an official source yet."
                  : "We don't have reliable information for this passport yet."}
              </span>
            </p>
          ) : (
            <p className={styles.muted}>
              Official source
              {visa.last_checked ? ` · Checked ${formatDay(visa.last_checked)}` : ""}
              {visa.source_url ? (
                <>
                  {" · "}
                  <a
                    href={visa.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className={styles.link}
                  >
                    {visa.source_name ?? "Source"}
                  </a>
                </>
              ) : null}
            </p>
          )}
        </>
      )}
      <p className={styles.muted}>{BORDER_NOTE}</p>
    </section>
  );
}

/** What's left to do: only things Wayfar actually knows about. */
function NextSteps({ trip }: { trip: Trip }) {
  const items = [
    { done: true, text: `Destination: ${trip.destination_name}` },
    {
      done: !!trip.start_date,
      text: trip.start_date ? "Travel dates added" : "Add your travel dates",
      href: trip.start_date ? undefined : `/trips/${trip.id}/edit`,
    },
    {
      done: !!trip.visa?.status && trip.visa.fit !== "too_long",
      text: "Check the entry rules",
      href: visaCheckHref(trip),
    },
  ];
  return (
    <section className={`${styles.card} ${styles.panel}`} aria-labelledby="trip-next">
      <h2 id="trip-next" className={styles.h2}>
        Before you go
      </h2>
      <ul className={styles.checklist}>
        {items.map((i) => (
          <li key={i.text}>
            <span className={styles.dot} data-done={i.done || undefined} aria-hidden="true">
              {i.done ? <CheckIcon size={12} /> : null}
            </span>
            <span className="sr-only">{i.done ? "Done: " : "To do: "}</span>
            {i.href && !i.done ? <Link href={i.href}>{i.text}</Link> : <span>{i.text}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function TripMenu({ trip }: { trip: Trip }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const remove = useDeleteTrip();

  useEffect(() => {
    if (!open) return;
    rootRef.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className={styles.menuWrap} ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.iconButton}
        aria-label="Trip options"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <MoreIcon size={18} />
      </button>
      {open ? (
        <div className={styles.menu} role="menu" aria-label="Trip options">
          <Link href={`/trips/${trip.id}/edit`} role="menuitem" className={styles.menuItem}>
            Edit trip
          </Link>
          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            data-danger=""
            onClick={() => {
              setOpen(false);
              setConfirming(true);
            }}
          >
            Delete trip
          </button>
        </div>
      ) : null}
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={`Delete “${trip.title}”?`}
        subtitle="The trip and its notes are removed for good. This can't be undone."
        icon={<AlertIcon size={18} />}
        width={460}
        footer={
          <>
            <SecondaryButton onClick={() => setConfirming(false)}>Cancel</SecondaryButton>
            <button
              type="button"
              className={styles.danger}
              disabled={remove.isPending}
              onClick={() =>
                remove.mutate(trip.id, {
                  onSuccess: () => {
                    toast("Trip deleted", { afterNavigation: true });
                    router.push("/trips");
                  },
                  onError: (e) => toast(e.message),
                })
              }
            >
              {remove.isPending ? "Deleting…" : "Delete trip"}
            </button>
          </>
        }
      >
        <p className={styles.muted} style={{ fontSize: 13, color: "var(--text)", margin: 0 }}>
          {trip.visibility !== "private"
            ? "It also disappears from your profile."
            : "Only you could see this trip."}
        </p>
      </Dialog>
    </div>
  );
}
