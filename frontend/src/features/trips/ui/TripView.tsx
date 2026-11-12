"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ApiError } from "@/shared/api/client";
import { formatDay } from "@/shared/lib/dates";
import { toast } from "@/shared/lib/toast";
import { CountryFlag } from "@/shared/ui/CountryFlag";
import { Dialog } from "@/shared/ui/Dialog";
import { SecondaryButton } from "@/shared/ui/form";
import { Stepper } from "@/shared/ui/Stepper";
import {
  AlertIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarIcon,
  CheckIcon,
  DocIcon,
  ClockIcon,
  InfoIcon,
  MoreIcon,
  PinIcon,
  ShieldCheckIcon,
  UsersIcon,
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
  coverPhoto,
  dayOfTrip,
  formatRange,
  plural,
  VISIBILITY,
  tripSteps,
  visaCheckHref,
  visaPill,
} from "../model/format";
import styles from "./trips.module.css";

const BORDER_NOTE = "Final entry decisions are made by border officials.";

/** Board Travel (trip overview), with the entry rule for the owner's own passport. */
export function TripView({
  id,
  username,
  nextUp,
}: {
  id: string;
  username?: string;
  /** Board Travel "Next up" for your own trip (the itinerary feature, composed by the page). */
  nextUp?: (trip: Trip) => ReactNode;
}) {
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
      <div className={styles.headRow}>
        <Link href="/trips" className={styles.back}>
          <ArrowLeftIcon size={14} /> My trips
        </Link>
        <Stepper steps={tripSteps(t.id)} current={3} label="Trip steps" />
      </div>

      <div className={styles.overview} data-step-content>
        <div className={styles.mainCol}>
          <Hero trip={t} />
          <PlanPanel trip={t} />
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
          {nextUp ? nextUp(t) : null}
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

  const photo = coverPhoto(trip.destination);

  return (
    <section className={`${styles.card} ${styles.hero}`} aria-labelledby="trip-title">
      <div
        className={styles.heroTop}
        data-photo={photo ? "" : undefined}
        style={photo ? { backgroundImage: `url(${photo})` } : undefined}
      >
        <CountryFlag code={trip.destination} width={photo ? 40 : 48} />
        <div className={styles.heroText}>
          <h1 id="trip-title" className={styles.heroTitle}>
            {trip.title}
          </h1>
          <span className={styles.heroSub}>{sub}</span>
        </div>
        {trip.is_mine ? <TripMenu trip={trip} /> : null}
      </div>
      <dl className={styles.facts}>
        <Fact icon={<PinIcon size={16} />} label="Destination" value={trip.destination_name} />
        <Fact
          icon={<CalendarIcon size={16} />}
          label="Length"
          value={trip.days ? plural(trip.days, "day") : "Not set"}
        />
        <Fact icon={<ClockIcon size={16} />} label="When" value={when} />
        {trip.is_mine ? (
          <Fact icon={<UsersIcon size={16} />} label="Travellers" value="Just you" />
        ) : null}
      </dl>
    </section>
  );
}

function Fact({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) {
  return (
    <div className={styles.fact}>
      <span className={styles.factIcon} aria-hidden="true">
        {icon}
      </span>
      <div className={styles.factText}>
        <dt>{label}</dt>
        <dd>{value}</dd>
      </div>
    </div>
  );
}

/** Entry rule for the traveller's passport. Follows the visa honesty rules. */
/**
 * The entry rule for the owner's passport, with the honesty notes. With `documents`, also
 * the list of what to have ready (board Organize, "Documents & entry requirements").
 */
export function VisaPanel({ trip, documents = false }: { trip: Trip; documents?: boolean }) {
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
            <span className={styles.visaIcon} data-tone={pill?.tone} aria-hidden="true">
              {pill?.tone === "ok" && visa.verified ? (
                <ShieldCheckIcon size={20} />
              ) : (
                <AlertIcon size={20} />
              )}
            </span>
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
      {documents ? <DocumentList trip={trip} /> : null}
      <p className={styles.muted}>{BORDER_NOTE}</p>
    </section>
  );
}

function visaDocument(trip: Trip): { text: string; badge: string; tone: "need" | "ok" | "bad" } {
  const v = trip.visa;
  const unsure = v && !v.verified ? " Confirm with the embassy." : "";
  switch (v?.status) {
    case "own_country":
    case "free_movement":
      return { text: "No visa needed with your passport.", badge: "Not needed", tone: "ok" };
    case "visa_free":
      return {
        text: `No visa needed${v.max_stay_days ? ` for stays up to ${v.max_stay_days} days` : ""}.${unsure}`,
        badge: "Not needed",
        tone: "ok",
      };
    case "visa_on_arrival":
      return {
        text: `You get it at the border when you arrive.${unsure}`,
        badge: "On arrival",
        tone: "need",
      };
    case "eta":
      return {
        text: `Apply online for an ETA before you travel.${unsure}`,
        badge: "Required",
        tone: "need",
      };
    case "evisa":
      return {
        text: `Apply online for an e-Visa before you travel.${unsure}`,
        badge: "Required",
        tone: "need",
      };
    case "visa_required":
      return {
        text: `Apply at the embassy before you travel.${unsure}`,
        badge: "Required",
        tone: "need",
      };
    case "no_admission":
      return { text: "Entry isn't allowed with this passport.", badge: "Not allowed", tone: "bad" };
    default:
      return { text: "We don't know yet. Confirm with the embassy.", badge: "Check", tone: "need" };
  }
}

function DocumentList({ trip }: { trip: Trip }) {
  const visa = visaDocument(trip);
  const rows = [
    {
      icon: <DocIcon size={16} />,
      name: "Passport",
      text: `Must be valid for your whole stay in ${trip.destination_name}.`,
      badge: "Required",
      tone: "need",
    },
    { icon: <ShieldCheckIcon size={16} />, name: "Visa", ...visa },
    {
      icon: <InfoIcon size={16} />,
      name: "Travel insurance",
      text: "Not mandatory, but strongly recommended.",
      badge: "Recommended",
      tone: "soft",
    },
  ];
  return (
    <ul className={styles.docList}>
      {rows.map((r) => (
        <li key={r.name}>
          <span className={styles.docIcon} aria-hidden="true">
            {r.icon}
          </span>
          <span className={styles.docText}>
            <strong>{r.name}</strong>
            <span>{r.text}</span>
          </span>
          <span className={styles.docBadge} data-tone={r.tone}>
            {r.badge}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** What's left to do: only things Wayfar actually knows about. */
/** The way into the day-by-day plan (board Plan). */
function PlanPanel({ trip }: { trip: Trip }) {
  const dated = !!trip.start_date;
  return (
    <section
      className={`${styles.card} ${styles.panel} ${styles.planPanel}`}
      aria-labelledby="trip-plan"
    >
      <span className={styles.planIcon} aria-hidden="true">
        <CalendarIcon size={18} />
      </span>
      <div className={styles.planText}>
        <h2 id="trip-plan" className={styles.h2}>
          Bookings and day plan
        </h2>
        <p className={styles.muted}>
          {dated
            ? `Keep flights, stays and tickets together, then plan each of the ${trip.days} days.`
            : "Save places now. Add travel dates to book flights and plan each day."}
        </p>
      </div>
      <div className={styles.planActions}>
        <Link href={`/trips/${trip.id}/organize`} className={styles.secondary}>
          Organize
        </Link>
        <Link
          href={dated ? `/trips/${trip.id}/plan` : `/trips/${trip.id}/edit`}
          className={styles.primary}
        >
          {dated ? "Open the plan" : "Add dates"} <ArrowRightIcon size={14} />
        </Link>
      </div>
    </section>
  );
}

function NextSteps({ trip }: { trip: Trip }) {
  const visa = trip.visa;
  // Only a verified rule the trip fits counts as done: an unconfirmed rule still
  // needs the traveller to check with the embassy.
  const entryDone = !!visa?.status && !!visa.verified && visa.fit !== "too_long";
  const items = [
    { done: true, text: `Destination chosen: ${trip.destination_name}` },
    {
      done: !!trip.start_date,
      text: trip.start_date ? "Travel dates added" : "Add your travel dates",
      href: trip.start_date ? undefined : `/trips/${trip.id}/edit`,
    },
    !visa
      ? { done: false, text: "Add your passport", href: "/settings" }
      : {
          done: entryDone,
          text: entryDone
            ? "Entry rules checked"
            : visa.fit === "too_long"
              ? "Fix the stay length"
              : "Confirm the entry rules",
          href: visaCheckHref(trip),
        },
  ];
  const doneCount = items.filter((i) => i.done).length;
  return (
    <section className={`${styles.card} ${styles.panel}`} aria-labelledby="trip-next">
      <div className={styles.panelHead}>
        <h2 id="trip-next" className={styles.h2}>
          Before you go
        </h2>
        <span className={styles.progressLabel}>
          {doneCount} of {items.length} done
        </span>
      </div>
      <div
        className={styles.progress}
        role="progressbar"
        aria-label="Trip preparation"
        aria-valuemin={0}
        aria-valuemax={items.length}
        aria-valuenow={doneCount}
      >
        <span style={{ width: `${(doneCount / items.length) * 100}%` }} />
      </div>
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
