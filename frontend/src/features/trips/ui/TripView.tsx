"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ApiError } from "@/shared/api/client";
import { formatDay, formatDayShort } from "@/shared/lib/dates";
import { toast } from "@/shared/lib/toast";
import { CountryFlag } from "@/shared/ui/CountryFlag";
import { Dialog } from "@/shared/ui/Dialog";
import { SecondaryButton } from "@/shared/ui/form";
import { Stepper } from "@/shared/ui/Stepper";
import {
  AlertIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  BedIcon,
  CalendarIcon,
  CheckIcon,
  ChevronRightIcon,
  DocIcon,
  ClockIcon,
  InfoIcon,
  MoreIcon,
  PinIcon,
  PlaneIcon,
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
  tripCover,
  dayOfTrip,
  formatRange,
  PASSPORT_MONTHS_AFTER,
  passportFit,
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
  travel,
  passportExpiry,
  documents,
  files,
}: {
  id: string;
  username?: string;
  /** The trip's documents with upload (the documents feature), for the Documents tab. */
  documents?: ReactNode;
  /** The files uploaded to the trip, so Essential documents can point to them. */
  files?: UploadedFile[];
  /** Board Travel "Next up" for your own trip (the itinerary feature, composed by the page). */
  nextUp?: (trip: Trip) => ReactNode;
  /** Flights, stays and planned days (the itinerary feature); undefined while loading. */
  travel?: TravelFacts;
  /** The traveller's passport expiry (profile): null without a passport, undefined while loading. */
  passportExpiry?: string | null;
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
  if (!t.role) {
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
    <TravelOverview
      trip={t}
      nextUp={nextUp}
      travel={travel}
      passportExpiry={passportExpiry}
      documents={documents}
      files={files}
    />
  );
}

/* ================= board Travel: "Everything when you need it" ================= */

/** What the itinerary knows about the trip (bookings and the day plan; composed by the page). */
export interface TravelFacts {
  outbound: { date: string; route: string } | null;
  inbound: { date: string; route: string } | null;
  flights: number;
  stays: number;
  tickets: number;
  plannedDays: number;
}

/** A file uploaded to the trip (the documents feature). */
export interface UploadedFile {
  title: string;
  filename: string;
  category: string;
}

type Tab = "overview" | "documents";

function TravelOverview({
  trip,
  nextUp,
  travel,
  passportExpiry,
  documents,
  files,
}: {
  trip: Trip;
  nextUp?: (trip: Trip) => ReactNode;
  travel?: TravelFacts;
  passportExpiry?: string | null;

  documents?: ReactNode;
  files?: UploadedFile[];
}) {
  const [tab, setTab] = useState<Tab>("overview");
  const owner = trip.role === "owner";
  // the trip's uploaded files are the owner's; companions keep their own checklist
  const docs = documentRows(trip, travel, passportExpiry, owner ? files : undefined);
  const viewer = trip.role === "viewer";
  const tripHref = `/trips/${trip.id}`;
  const tabButton = (id: Tab, label: string) => (
    <button
      type="button"
      className={styles.tab}
      aria-current={tab === id ? "page" : undefined}
      onClick={() => setTab(id)}
    >
      {label}
    </button>
  );

  return (
    <div className={styles.page}>
      <div className={styles.headRow}>
        <div className={styles.headLeft}>
          <Link href="/trips" className={styles.back}>
            <ArrowLeftIcon size={14} /> Back
          </Link>
          <div className={styles.headText} data-step-content>
            <h1 className={styles.h1}>Everything when you need it</h1>
            <p className={styles.lead}>
              Your itinerary and essential documents for {trip.title}, in one place.
            </p>
          </div>
        </div>
        <Stepper steps={tripSteps(trip.id)} current={3} label="Trip steps" />
      </div>

      <div className={styles.tabsRow}>
        <nav className={styles.tabs} aria-label="Trip sections">
          {tabButton("overview", "Overview")}
          {tabButton("documents", "Documents")}
          {/* viewers read the plan on the trip's schedule; the planning steps are for editing */}
          <Link href={viewer ? tripHref : `${tripHref}/plan`} className={styles.tab}>
            Itinerary
          </Link>
          {viewer ? null : (
            <Link href={`${tripHref}/organize`} className={styles.tab}>
              Bookings
            </Link>
          )}
        </nav>
        {owner ? <TripMenu trip={trip} boxed /> : null}
      </div>

      {tab === "overview" ? (
        <div className={styles.travelGrid} data-step-content>
          <Hero trip={trip} travel={travel} docs={docs} />
          {nextUp ? nextUp(trip) : <div />}
          <EssentialDocuments rows={docs} />
          <TravelChecklist trip={trip} travel={travel} passportExpiry={passportExpiry} />
          <VisaPanel trip={trip} />
          <ShareCard trip={trip} />
        </div>
      ) : (
        <div className={styles.travelGrid} data-step-content>
          {(owner ? documents : null) ?? <EssentialDocuments rows={docs} />}
          <VisaPanel trip={trip} documents />
        </div>
      )}
    </div>
  );
}

type DocRow = {
  icon: ReactNode;
  name: string;
  text: string;
  badge: string;
  tone: "need" | "ok" | "bad" | "soft";
  href?: string;
};

/** "15 Aug 2030" */
const longDate = (iso: string) => `${formatDayShort(iso)} ${iso.slice(0, 4)}`;

/** The uploaded files a row is about: by name (passport, visa…) or by group (flights…). */
function filesFor(files: UploadedFile[] | undefined, test: RegExp | string) {
  return (files ?? []).filter((f) =>
    typeof test === "string" ? f.category === test : test.test(`${f.title} ${f.filename}`),
  );
}

/** "Valid until 4 Jul 2033 · Passport scan uploaded" */
function withFiles(row: DocRow, found: UploadedFile[]): DocRow {
  if (found.length === 0) return row;
  const what = found.length === 1 ? `${found[0].title} uploaded` : `${found.length} files uploaded`;
  return { ...row, text: row.text ? `${row.text} · ${what}` : what };
}

function documentRows(
  trip: Trip,
  travel: TravelFacts | undefined,
  passportExpiry: string | null | undefined,
  files?: UploadedFile[],
): DocRow[] {
  const end = trip.end_date ?? trip.start_date;
  const passport: DocRow =
    passportExpiry === null
      ? {
          icon: <DocIcon size={16} />,
          name: "Passport",
          text: "Add your passport to check it's valid for the trip.",
          badge: "Add",
          tone: "need",
          href: "/settings",
        }
      : passportExpiry === undefined
        ? {
            icon: <DocIcon size={16} />,
            name: "Passport",
            text: `Must be valid for your whole stay in ${trip.destination_name}.`,
            badge: "Check",
            tone: "need",
          }
        : end && passportFit(passportExpiry, end) === "expires"
          ? {
              icon: <DocIcon size={16} />,
              name: "Passport",
              text: `Expires ${longDate(passportExpiry)}, before the trip ends.`,
              badge: "Renew",
              tone: "bad",
              href: "/settings",
            }
          : end && passportFit(passportExpiry, end) === "short"
            ? {
                icon: <DocIcon size={16} />,
                name: "Passport",
                text: `Expires ${longDate(passportExpiry)}, less than ${PASSPORT_MONTHS_AFTER} months after the trip. Many countries ask for ${PASSPORT_MONTHS_AFTER}: check the entry rules.`,
                badge: "Check",
                tone: "need",
              }
            : {
                icon: <DocIcon size={16} />,
                name: "Passport",
                text: `Valid until ${longDate(passportExpiry)}`,
                badge: "Valid",
                tone: "ok",
              };
  const visa = visaDocument(trip);
  const count = (n: number, one: string, many: string) =>
    n === 0 ? "" : `${n} ${n === 1 ? one : many}`;
  const organize = `/trips/${trip.id}/organize`;
  const insurance = filesFor(files, /insur|polic/i);
  return [
    withFiles(passport, filesFor(files, /passport/i)),
    withFiles(
      { icon: <ShieldCheckIcon size={16} />, name: "Visa", ...visa, href: visaCheckHref(trip) },
      filesFor(files, /visa|\beta\b|permit/i),
    ),
    ...[
      travel?.flights
        ? {
            icon: <PlaneIcon size={16} />,
            name: "Flight tickets",
            text: count(travel.flights, "flight", "flights"),
            badge: "Added",
            tone: "ok",
            href: organize,
          }
        : {
            icon: <PlaneIcon size={16} />,
            name: "Flight tickets",
            text: "No flights added yet.",
            badge: "Add",
            tone: "need",
            href: organize,
          },
      travel?.stays
        ? {
            icon: <BedIcon size={16} />,
            name: "Hotel bookings",
            text: count(travel.stays, "booking", "bookings"),
            badge: "Added",
            tone: "ok",
            href: organize,
          }
        : {
            icon: <BedIcon size={16} />,
            name: "Hotel bookings",
            text: "No stays added yet.",
            badge: "Add",
            tone: "need",
            href: organize,
          },
    ].map((row, i) => withFiles(row as DocRow, filesFor(files, i === 0 ? "flights" : "stays"))),
    insurance.length > 0
      ? {
          icon: <InfoIcon size={16} />,
          name: "Travel insurance",
          text: insurance.length === 1 ? insurance[0].filename : `${insurance.length} files`,
          badge: "Added",
          tone: "ok",
        }
      : {
          icon: <InfoIcon size={16} />,
          name: "Travel insurance",
          text: "Not mandatory, but strongly recommended.",
          badge: "Recommended",
          tone: "soft",
        },
  ];
}

function EssentialDocuments({ rows }: { rows: DocRow[] }) {
  const open = rows.filter((r) => r.tone === "need" || r.tone === "bad").length;
  return (
    <section className={`${styles.card} ${styles.panel}`} aria-labelledby="trip-docs">
      <div className={styles.panelHead}>
        <h2 id="trip-docs" className={styles.h2}>
          Essential documents
        </h2>
        <span className={styles.readyNote} data-ready={open === 0 || undefined}>
          {open === 0 ? "All ready" : `${open} to check`}
        </span>
      </div>
      <ul className={`${styles.docList} ${styles.essentials}`}>
        {rows.map((r) => {
          const body = (
            <>
              <span className={styles.docTile} aria-hidden="true">
                {r.icon}
              </span>
              <span className={styles.docText}>
                <strong>{r.name}</strong>
                <span>{r.text}</span>
              </span>
              <span className={styles.docBadge} data-tone={r.tone}>
                {r.badge}
              </span>
              <span className={styles.docGo} aria-hidden="true">
                {r.href ? <ChevronRightIcon size={14} /> : null}
              </span>
            </>
          );
          return (
            <li key={r.name}>
              {r.href ? (
                <Link href={r.href} className={styles.docRow}>
                  {body}
                </Link>
              ) : (
                <div className={styles.docRow}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Things to do before the trip. Only what Wayfar actually knows about counts as done. */
function TravelChecklist({
  trip,
  travel,
  passportExpiry,
}: {
  trip: Trip;
  travel?: TravelFacts;
  passportExpiry?: string | null;
}) {
  const visa = trip.visa;
  const end = trip.end_date ?? trip.start_date;
  // only a verified rule the trip fits counts: an unconfirmed one still needs the embassy
  const entryDone = !!visa?.status && !!visa.verified && visa.fit !== "too_long";
  const t = `/trips/${trip.id}`;
  const items = [
    { done: !!trip.start_date, text: "Add travel dates", href: `${t}/edit` },
    {
      done: !!passportExpiry && !!end && passportExpiry >= end,
      text: "Check passport validity",
      href: "/settings",
    },
    {
      done: entryDone,
      text: visa?.fit === "too_long" ? "Fix the stay length" : "Check entry requirements",
      href: visa ? visaCheckHref(trip) : "/settings",
    },
    { done: !!travel?.flights, text: "Book flights", href: `${t}/organize` },
    { done: !!travel?.stays, text: "Book accommodation", href: `${t}/organize` },
    {
      done: !!trip.days && (travel?.plannedDays ?? 0) >= trip.days,
      text: trip.days
        ? `Plan every day (${travel?.plannedDays ?? 0}/${trip.days})`
        : "Plan your days",
      href: trip.start_date ? `${t}/plan` : `${t}/edit`,
    },
  ];
  const done = items.filter((i) => i.done).length;
  return (
    <section className={`${styles.card} ${styles.panel}`} aria-labelledby="trip-check">
      <div className={styles.panelHead}>
        <h2 id="trip-check" className={styles.h2}>
          Travel checklist
        </h2>
        <span className={styles.checkCount}>
          <span>
            {done}/{items.length}
          </span>
          <span
            className={styles.progress}
            role="progressbar"
            aria-label="Trip preparation"
            aria-valuemin={0}
            aria-valuemax={items.length}
            aria-valuenow={done}
          >
            <span style={{ width: `${(done / items.length) * 100}%` }} />
          </span>
        </span>
      </div>
      <ul className={styles.checkRows}>
        {items.map((i) => (
          <li key={i.text}>
            <Link href={i.href} className={styles.checkRow}>
              <span className={styles.checkBox} data-done={i.done || undefined} aria-hidden="true">
                {i.done ? <CheckIcon size={12} /> : null}
              </span>
              <span className="sr-only">{i.done ? "Done: " : "To do: "}</span>
              <span className={styles.checkText}>{i.text}</span>
              <ChevronRightIcon size={14} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "Just you", or how many are travelling (the owner and companions). */
const travellers = (t: Trip) => (t.companions ? plural(t.companions + 1, "traveller") : "Just you");

function ShareCard({ trip }: { trip: Trip }) {
  const v = VISIBILITY[trip.visibility];
  return (
    <section
      className={`${styles.card} ${styles.panel} ${styles.shareCard}`}
      aria-labelledby="trip-share"
    >
      <span className={styles.shareIcon} aria-hidden="true">
        <UsersIcon size={18} />
      </span>
      <div className={styles.shareText}>
        <h2 id="trip-share" className={styles.h2}>
          Share trip
        </h2>
        <p className={styles.muted} style={{ fontSize: 13, color: "var(--text)" }}>
          {trip.companions
            ? `${plural(trip.companions, "companion")} on this trip. `
            : "Invite companions to plan it with you. "}
          <strong style={{ color: "var(--ink)" }}>{v.label}</strong> · {v.hint}.
          {trip.state === "draft" && trip.visibility !== "private"
            ? " Drafts stay hidden until they have dates."
            : ""}
        </p>
      </div>
      <Link href={`/trips/${trip.id}?dialog=share`} className={styles.secondary}>
        {trip.role === "owner" ? "Invite people" : "Who's on it"}
      </Link>
    </section>
  );
}

function Hero({ trip, travel, docs }: { trip: Trip; travel?: TravelFacts; docs?: DocRow[] }) {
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

  const photo = tripCover(trip);
  // on the Travel board the page title is "Everything when you need it"
  const Title = docs ? "h2" : "h1";

  return (
    <section className={`${styles.card} ${styles.hero}`} aria-labelledby="trip-title">
      <div
        className={styles.heroTop}
        data-photo={photo ? "" : undefined}
        style={
          photo
            ? {
                backgroundImage: `url(${photo.src})`,
                backgroundPosition: photo.focus,
              }
            : undefined
        }
      >
        {photo ? null : <CountryFlag code={trip.destination} width={48} />}
        <div className={styles.heroText}>
          {photo ? (
            <span className={styles.heroEyebrow}>
              <CountryFlag code={trip.destination} width={20} />
              {trip.destination_name}
            </span>
          ) : null}
          <Title id="trip-title" className={styles.heroTitle}>
            {trip.title}
          </Title>
          <span className={styles.heroSub}>{sub}</span>
          {docs && trip.start_date ? (
            <Link href={`/trips/${trip.id}/plan`} className={styles.heroCta}>
              View itinerary <ArrowRightIcon size={14} />
            </Link>
          ) : null}
        </div>
        {trip.role === "owner" && !docs ? <TripMenu trip={trip} /> : null}
      </div>
      {docs ? (
        <TravelFactsList trip={trip} travel={travel} docs={docs} />
      ) : (
        <dl className={styles.facts}>
          <Fact icon={<PinIcon size={16} />} label="Destination" value={trip.destination_name} />
          <Fact
            icon={<CalendarIcon size={16} />}
            label="Length"
            value={trip.days ? plural(trip.days, "day") : "Not set"}
          />
          <Fact icon={<ClockIcon size={16} />} label="When" value={when} />
          {trip.role ? (
            <Fact icon={<UsersIcon size={16} />} label="Travellers" value={travellers(trip)} />
          ) : null}
        </dl>
      )}
    </section>
  );
}

/** Board Travel's strip under the photo: the flights there and back, travellers, documents. */
function TravelFactsList({
  trip,
  travel,
  docs,
}: {
  trip: Trip;
  travel?: TravelFacts;
  docs: DocRow[];
}) {
  const open = docs.filter((r) => r.tone === "need" || r.tone === "bad").length;
  return (
    <dl className={styles.facts}>
      {travel?.outbound ? (
        <Fact
          icon={<PlaneIcon size={16} />}
          label={travel.outbound.route || "Outbound flight"}
          value={formatDayShort(travel.outbound.date)}
        />
      ) : (
        <Fact icon={<PinIcon size={16} />} label="Destination" value={trip.destination_name} />
      )}
      {travel?.inbound ? (
        <Fact
          icon={<PlaneIcon size={16} style={{ transform: "scaleX(-1)" }} />}
          label={travel.inbound.route || "Return flight"}
          value={formatDayShort(travel.inbound.date)}
        />
      ) : (
        <Fact
          icon={<CalendarIcon size={16} />}
          label="Length"
          value={trip.days ? plural(trip.days, "day") : "Not set"}
        />
      )}
      <Fact icon={<UsersIcon size={16} />} label="Travellers" value={travellers(trip)} />
      <Fact
        icon={<DocIcon size={16} />}
        label={open === 0 ? "Documents ready" : "Documents"}
        value={open === 0 ? "All set" : `${open} to check`}
      />
    </dl>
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

function TripMenu({ trip, boxed = false }: { trip: Trip; boxed?: boolean }) {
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
        className={boxed ? styles.menuBoxed : styles.iconButton}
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
