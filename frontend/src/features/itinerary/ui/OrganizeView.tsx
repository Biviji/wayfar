"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "@/shared/lib/toast";
import { Dialog } from "@/shared/ui/Dialog";
import { Dropdown } from "@/shared/ui/Dropdown";
import { SecondaryButton } from "@/shared/ui/form";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarIcon,
  InfoIcon,
  MoreIcon,
  PencilIcon,
  PinIcon,
  PlusIcon,
  TrashIcon,
} from "@/shared/ui/icons";
import { AlertIcon, Bone, SkeletonGroup, StatusScreen } from "@/shared/ui/states";
import { Stepper } from "@/shared/ui/Stepper";
import { useBookings, useDeleteBooking, type Booking, type BookingKind } from "../api/bookings";
import { bookingSummary, tripSteps } from "../model/bookings";
import {
  FlightDialog,
  PlaceDialog,
  StayDialog,
  TicketDialog,
  type BookingTrip,
} from "./BookingDialogs";
import { BookingIcon } from "./BookingIcon";
import styles from "./itinerary.module.css";

const SECTIONS: {
  kind: BookingKind;
  title: string;
  text: string;
  add: string;
  empty: string;
  emptyText: string;
}[] = [
  {
    kind: "flight",
    title: "Flights",
    text: "Add your flight details to keep them in one place.",
    add: "Add flight",
    empty: "No flights added yet",
    emptyText: "Add your flight to keep all details in one place.",
  },
  {
    kind: "stay",
    title: "Accommodation",
    text: "Add hotels, hostels or other stays.",
    add: "Add stay",
    empty: "No accommodation added yet",
    emptyText: "Add your stay to see all booking details here.",
  },
  {
    kind: "ticket",
    title: "Tickets & activities",
    text: "Add attraction tickets, tours or events.",
    add: "Add ticket",
    empty: "No tickets added yet",
    emptyText: "Add tickets to keep all your reservations in one place.",
  },
  {
    kind: "place",
    title: "Places",
    text: "Save places you want to visit.",
    add: "Add place",
    empty: "No places added yet",
    emptyText: "Add places to keep track of what you want to see.",
  },
];

type Editing = { kind: BookingKind; booking: Booking | null } | null;

/**
 * Board Organize: step 2 of a trip. Flights, stays, tickets and places, plus the entry
 * requirements for the traveller's passport (`entry`, from the trips feature) and the trip's
 * documents with upload (`documents`, from the documents feature).
 */
export function OrganizeView({
  trip,
  entry,
  documents,
}: {
  trip: BookingTrip;
  entry: ReactNode;
  documents?: ReactNode;
}) {
  const bookings = useBookings(trip.id);
  const [editing, setEditing] = useState<Editing>(null);
  const tripHref = `/trips/${encodeURIComponent(trip.id)}`;
  const dated = !!trip.startDate && !!trip.endDate;
  const close = () => setEditing(null);

  const section = (s: (typeof SECTIONS)[number]) => {
    const rows = (bookings.data ?? []).filter((b) => b.kind === s.kind);
    const needsDates = !dated && s.kind !== "place";
    return (
      <section key={s.kind} className={styles.card} aria-labelledby={`org-${s.kind}`}>
        <div className={styles.sectionHead}>
          <BookingIcon kind={s.kind} size={18} />
          <div className={styles.sectionText}>
            <h2 id={`org-${s.kind}`} className={styles.dayTitle}>
              {s.title}
            </h2>
            <p className={styles.muted}>{s.text}</p>
          </div>
          {needsDates ? null : (
            <button
              type="button"
              className={styles.addPill}
              onClick={() => setEditing({ kind: s.kind, booking: null })}
            >
              <PlusIcon size={14} /> {s.add}
            </button>
          )}
        </div>
        {bookings.isPending ? (
          <SkeletonGroup label={`Loading ${s.title.toLowerCase()}…`}>
            <Bone width="100%" height={52} />
          </SkeletonGroup>
        ) : needsDates && rows.length === 0 ? (
          <div className={styles.emptyRow}>
            <CalendarIcon size={16} />
            <span>
              <strong>Add travel dates first</strong>
              <span>
                {s.title} need the trip&apos;s dates.{" "}
                <Link href={`${tripHref}/edit`} className={styles.inlineLink}>
                  Add dates
                </Link>
              </span>
            </span>
          </div>
        ) : rows.length === 0 ? (
          <div className={styles.emptyRow}>
            <BookingIcon kind={s.kind} bare />
            <span>
              <strong>{s.empty}</strong>
              <span>{s.emptyText}</span>
            </span>
          </div>
        ) : (
          <ul className={styles.bookingList}>
            {rows.map((b) => (
              <BookingRow
                key={b.id}
                booking={b}
                tripId={trip.id}
                onEdit={() => setEditing({ kind: b.kind, booking: b })}
              />
            ))}
          </ul>
        )}
      </section>
    );
  };

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <div className={styles.headLeft}>
          <Link href={tripHref} className={styles.back}>
            <ArrowLeftIcon size={14} /> Back
          </Link>
          <header className={styles.header} data-step-content>
            <h1 className={styles.title}>Organize your trip</h1>
            <p className={styles.subtitle}>Add flights, hotels, tickets and places.</p>
          </header>
        </div>
        <Stepper steps={tripSteps(trip.id)} current={1} label="Trip steps" />
      </div>

      {bookings.isError ? (
        <StatusScreen
          framed
          tone="danger"
          headingLevel={2}
          icon={<AlertIcon />}
          title="We couldn't load your bookings"
          actions={[{ label: "Try again", onClick: () => void bookings.refetch(), primary: true }]}
        >
          {bookings.error.message}
        </StatusScreen>
      ) : null}

      <div className={styles.layout} data-step-content>
        <div className={styles.main}>
          {section(SECTIONS[0])}
          {section(SECTIONS[1])}
          {entry}
          {documents}
          {section(SECTIONS[2])}
          {section(SECTIONS[3])}
        </div>

        <aside className={styles.side} aria-label="Trip summary">
          <section className={styles.card}>
            <div className={styles.sideHead}>
              <h2 className={styles.sideTitle}>{trip.title}</h2>
              <Link
                href={`${tripHref}/edit`}
                className={styles.iconLink}
                aria-label="Edit trip details"
              >
                <PencilIcon size={15} />
              </Link>
            </div>
            <p className={styles.sideMeta}>
              <PinIcon size={14} /> {trip.destinationName}
            </p>
            <p className={styles.sideMeta}>
              <CalendarIcon size={14} /> {trip.dates}
            </p>
            <div className={styles.tip}>
              <InfoIcon size={14} />
              <span>
                Check the latest entry requirements before your trip, as rules may change.
              </span>
            </div>
          </section>
          <Link href={dated ? `${tripHref}/plan` : `${tripHref}/edit`} className={styles.continue}>
            {dated ? "Continue to plan" : "Add dates to plan"} <ArrowRightIcon size={15} />
          </Link>
        </aside>
      </div>

      <FlightDialog
        open={editing?.kind === "flight"}
        onClose={close}
        trip={trip}
        booking={editing?.booking}
      />
      <StayDialog
        open={editing?.kind === "stay"}
        onClose={close}
        trip={trip}
        booking={editing?.booking}
      />
      <TicketDialog
        open={editing?.kind === "ticket"}
        onClose={close}
        trip={trip}
        booking={editing?.booking}
      />
      <PlaceDialog
        open={editing?.kind === "place"}
        onClose={close}
        trip={trip}
        booking={editing?.booking}
      />
    </div>
  );
}

const KIND_LABEL: Record<BookingKind, string> = {
  flight: "flight",
  stay: "stay",
  ticket: "ticket",
  place: "place",
};

function BookingRow({
  booking,
  tripId,
  onEdit,
}: {
  booking: Booking;
  tripId: string;
  onEdit: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const remove = useDeleteBooking(tripId);
  const button = useRef<HTMLButtonElement>(null);
  const name = booking.kind === "flight" ? `Flight ${booking.title}` : booking.title;
  const summary = bookingSummary(booking);

  return (
    <li className={styles.bookingRow}>
      <div className={styles.itemText}>
        <span className={styles.itemTitle}>{name}</span>
        {summary ? <span className={styles.itemMeta}>{summary}</span> : null}
      </div>
      <button
        ref={button}
        type="button"
        className={styles.more}
        aria-label={`Options for ${name}`}
        aria-haspopup="menu"
        aria-expanded={menu}
        onClick={() => setMenu((v) => !v)}
      >
        <MoreIcon size={16} />
      </button>
      <Dropdown
        open={menu}
        onClose={(returnFocus) => {
          setMenu(false);
          if (returnFocus) button.current?.focus();
        }}
        anchors={[button]}
        label={`Options for ${name}`}
        width={180}
      >
        <div role="menu" className={styles.menu}>
          <button
            type="button"
            role="menuitem"
            data-autofocus
            className={styles.menuItem}
            onClick={() => {
              setMenu(false);
              onEdit();
            }}
          >
            <PencilIcon size={15} /> Edit
          </button>
          <button
            type="button"
            role="menuitem"
            data-danger
            className={styles.menuItem}
            onClick={() => {
              setMenu(false);
              setConfirm(true);
            }}
          >
            <TrashIcon size={15} /> Delete
          </button>
        </div>
      </Dropdown>
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={`Delete this ${KIND_LABEL[booking.kind]}?`}
        subtitle={name}
        width={420}
        footer={
          <>
            <SecondaryButton onClick={() => setConfirm(false)}>Cancel</SecondaryButton>
            <button
              type="button"
              className={styles.danger}
              disabled={remove.isPending}
              onClick={() =>
                remove.mutate(booking.id, {
                  onSuccess: () => {
                    setConfirm(false);
                    toast("Deleted");
                  },
                  onError: (e) => toast(e.message),
                })
              }
            >
              {remove.isPending ? "Deleting…" : "Delete"}
            </button>
          </>
        }
      >
        <p className={styles.muted} style={{ margin: 0 }}>
          It will be removed from this trip. This can&apos;t be undone.
        </p>
      </Dialog>
    </li>
  );
}
