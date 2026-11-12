"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { todayIso } from "@/shared/lib/dates";
import { toast } from "@/shared/lib/toast";
import { Dialog } from "@/shared/ui/Dialog";
import { Dropdown } from "@/shared/ui/Dropdown";
import { SecondaryButton } from "@/shared/ui/form";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarIcon,
  ChevronRightIcon,
  MoreIcon,
  PencilIcon,
  PinIcon,
  PlusIcon,
  TrashIcon,
} from "@/shared/ui/icons";
import { AlertIcon, Bone, SkeletonGroup, StatusScreen } from "@/shared/ui/states";
import { Stepper } from "@/shared/ui/Stepper";
import { useBookings } from "../api/bookings";
import { useDeletePlanItem, usePlanItems, type PlanItem } from "../api/itinerary";
import { eventsOn, tripSteps, type DayEvent } from "../model/bookings";
import { byDay, categoryLabel, dayChip, dayTitle, hhmm, tripDays } from "../model/plan";
import { ActivityDialog } from "./ActivityDialog";
import { BookingIcon } from "./BookingIcon";
import { CategoryIcon } from "./CategoryIcon";
import styles from "./itinerary.module.css";

/** What the plan screen needs to know about the trip (the page loads it). */
export interface PlanTrip {
  id: string;
  title: string;
  destination: string;
  destinationName: string;
  startDate: string | null;
  endDate: string | null;
  /** "12 – 26 Mar 2026" */
  dates: string;
}

/** Board Plan ("Build your itinerary"): the trip's days, what's planned on each, add/edit. */
export function PlanView({ trip }: { trip: PlanTrip }) {
  const tripHref = `/trips/${encodeURIComponent(trip.id)}`;

  if (!trip.startDate || !trip.endDate) {
    return (
      <div className={styles.page}>
        <Link href={tripHref} className={styles.back}>
          <ArrowLeftIcon size={14} /> Back to trip
        </Link>
        <StatusScreen
          framed
          headingLevel={1}
          icon={<CalendarIcon size={40} />}
          title="Add travel dates to plan your days"
          actions={[
            { label: "Add dates", href: `${tripHref}/edit`, primary: true },
            { label: "Back to trip", href: tripHref },
          ]}
        >
          {trip.title} is a draft without dates. Once it has dates, you can plan each day here.
        </StatusScreen>
      </div>
    );
  }
  return <Planner trip={trip} start={trip.startDate} end={trip.endDate} />;
}

function Planner({ trip, start, end }: { trip: PlanTrip; start: string; end: string }) {
  const params = useSearchParams();
  const items = usePlanItems(trip.id);
  const bookings = useBookings(trip.id);
  const days = useMemo(() => tripDays(start, end), [start, end]);
  const grouped = useMemo(() => byDay(items.data ?? []), [items.data]);

  // the chosen day lives in the URL, so a reload or a shared link opens the same day
  const today = todayIso();
  const fallback = days.includes(today) ? today : days[0];
  const asked = params.get("day");
  const day = asked && days.includes(asked) ? asked : fallback;
  // the browser's own history API: Next keeps useSearchParams in sync with it, so switching
  // days is instant (router.replace would ask the server to render the page again)
  const selectDay = (d: string) => window.history.replaceState(null, "", `?day=${d}`);

  const [dialog, setDialog] = useState<{ open: boolean; item: PlanItem | null }>({
    open: false,
    item: null,
  });
  const openAdd = () => setDialog({ open: true, item: null });
  const openEdit = (item: PlanItem) => setDialog({ open: true, item });

  const outside = (items.data ?? []).filter((i) => !days.includes(i.day));
  const plannedDays = days.filter((d) => grouped.has(d)).length;
  const index = days.indexOf(day);
  const tripHref = `/trips/${encodeURIComponent(trip.id)}`;

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <div className={styles.headLeft}>
          <Link href={tripHref} className={styles.back}>
            <ArrowLeftIcon size={14} /> Back
          </Link>
          <header className={styles.header} data-step-content>
            <h1 className={styles.title}>Build your itinerary</h1>
            <p className={styles.subtitle}>
              Arrange activities by day and view the complete route on the map.
            </p>
          </header>
        </div>
        <Stepper steps={tripSteps(trip.id)} current={2} label="Trip steps" />
      </div>

      <div className={styles.layout} data-step-content>
        <div className={styles.main}>
          <DayStrip days={days} day={day} grouped={grouped} onSelect={selectDay} />

          <section
            className={styles.card}
            aria-labelledby="plan-day-title"
            id="plan-day"
            aria-busy={items.isPending || undefined}
          >
            <div className={styles.dayHead}>
              <h2 id="plan-day-title" className={styles.dayTitle}>
                {dayTitle(day)}
              </h2>
              <span className={styles.dayOf}>
                Day {index + 1} of {days.length}
              </span>
            </div>

            <Booked
              events={eventsOn(bookings.data ?? [], day)}
              organizeHref={`${tripHref}/organize`}
            />

            {items.isPending ? (
              <SkeletonGroup
                label="Loading your plan…"
                style={{ display: "flex", flexDirection: "column", gap: 10 }}
              >
                {[0, 1, 2].map((i) => (
                  <div key={i} className={styles.skeletonRow}>
                    <Bone width={40} height={12} />
                    <Bone width="60%" height={14} />
                  </div>
                ))}
              </SkeletonGroup>
            ) : items.isError ? (
              <StatusScreen
                tone="danger"
                headingLevel={2}
                icon={<AlertIcon />}
                title="We couldn't load your plan"
                actions={[
                  { label: "Try again", onClick: () => void items.refetch(), primary: true },
                ]}
              >
                {items.error.message}
              </StatusScreen>
            ) : (
              <DayList items={grouped.get(day) ?? []} tripId={trip.id} onEdit={openEdit} />
            )}

            {items.isSuccess ? (
              <button type="button" className={styles.addButton} onClick={openAdd}>
                <PlusIcon size={15} /> Add activity
              </button>
            ) : null}
          </section>

          {outside.length ? (
            <section className={styles.card} aria-labelledby="plan-outside">
              <h2 id="plan-outside" className={styles.dayTitle}>
                Outside your trip dates
              </h2>
              <p className={styles.muted}>
                The trip dates changed, so these activities no longer fall on a trip day. Move them
                to a day of the trip or delete them.
              </p>
              <DayList items={outside} tripId={trip.id} onEdit={openEdit} showDay />
            </section>
          ) : null}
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
            <div className={styles.progressBlock}>
              <span className={styles.progressLabel}>
                <strong>{plannedDays}</strong> of {days.length} days planned
              </span>
              <span className={styles.progress} aria-hidden="true">
                <span style={{ width: `${(plannedDays / days.length) * 100}%` }} />
              </span>
            </div>
            <nav aria-label="Trip" className={styles.sideNav}>
              <Link href={tripHref} className={styles.sideLink}>
                Trip overview and visa <ChevronRightIcon size={14} />
              </Link>
              <Link href={`${tripHref}/edit`} className={styles.sideLink}>
                Dates, destination and sharing <ChevronRightIcon size={14} />
              </Link>
            </nav>
          </section>
          <Link href={tripHref} className={styles.continue}>
            Continue to travel <ArrowRightIcon size={15} />
          </Link>
        </aside>
      </div>

      <ActivityDialog
        open={dialog.open}
        onClose={() => setDialog((d) => ({ ...d, open: false }))}
        tripId={trip.id}
        tripTitle={trip.title}
        days={days}
        day={day}
        item={dialog.item}
        onSaved={(saved) => {
          if (saved !== day && days.includes(saved)) selectDay(saved);
        }}
      />
    </div>
  );
}

/* ---------------- what's booked that day (from Organize) ---------------- */

function Booked({ events, organizeHref }: { events: DayEvent[]; organizeHref: string }) {
  if (events.length === 0) return null;
  return (
    <div className={styles.booked}>
      <p className={styles.bookedTitle}>
        Booked for this day ·{" "}
        <Link href={organizeHref} className={styles.inlineLink}>
          Edit bookings
        </Link>
      </p>
      {events.map((e) => (
        <div key={e.key} className={styles.bookedRow}>
          <span className={styles.time}>{e.time || "–"}</span>
          <BookingIcon kind={e.kind} size={14} />
          <span>
            {e.title}
            {e.detail ? <span className={styles.bookedDetail}> · {e.detail}</span> : null}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ---------------- the day strip ---------------- */

function DayStrip({
  days,
  day,
  grouped,
  onSelect,
}: {
  days: string[];
  day: string;
  grouped: Map<string, PlanItem[]>;
  onSelect: (day: string) => void;
}) {
  const index = days.indexOf(day);
  const strip = useRef<HTMLDivElement>(null);
  const select = (d: string) => {
    onSelect(d);
    // keep the chosen day in view when the arrows move past the edge
    requestAnimationFrame(() =>
      strip.current
        ?.querySelector(`[data-day="${d}"]`)
        ?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" }),
    );
  };
  return (
    <nav className={styles.stripRow} aria-label="Trip days">
      <button
        type="button"
        className={styles.stripArrow}
        aria-label="Previous day"
        disabled={index <= 0}
        onClick={() => select(days[index - 1])}
      >
        <ArrowLeftIcon size={14} />
      </button>
      <div ref={strip} className={styles.strip}>
        {days.map((d, i) => {
          const chip = dayChip(d);
          const count = grouped.get(d)?.length ?? 0;
          return (
            <button
              key={d}
              type="button"
              data-day={d}
              className={styles.dayChip}
              aria-current={d === day ? "date" : undefined}
              aria-controls="plan-day"
              aria-label={`${dayTitle(d)}, day ${i + 1}, ${count ? `${count} planned` : "nothing planned"}`}
              onClick={() => select(d)}
            >
              <span className={styles.chipWeekday}>{chip.weekday}</span>
              <span className={styles.chipDate}>{chip.date}</span>
              <span className={styles.chipDots} aria-hidden="true">
                {count ? Array.from({ length: Math.min(count, 4) }, (_, k) => <i key={k} />) : null}
              </span>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        className={styles.stripArrow}
        aria-label="Next day"
        disabled={index >= days.length - 1}
        onClick={() => select(days[index + 1])}
      >
        <ArrowRightIcon size={14} />
      </button>
    </nav>
  );
}

/* ---------------- one day's activities ---------------- */

function DayList({
  items,
  tripId,
  onEdit,
  showDay,
}: {
  items: PlanItem[];
  tripId: string;
  onEdit: (item: PlanItem) => void;
  showDay?: boolean;
}) {
  if (items.length === 0) {
    return (
      <div className={styles.empty}>
        <p className={styles.emptyTitle}>Nothing planned for this day yet</p>
        <p className={styles.muted}>
          Add places to visit, meals, transfers or free time. Times are optional.
        </p>
      </div>
    );
  }
  return (
    <ol className={styles.list}>
      {items.map((item) => (
        <PlanRow key={item.id} item={item} tripId={tripId} onEdit={onEdit} showDay={showDay} />
      ))}
    </ol>
  );
}

function PlanRow({
  item,
  tripId,
  onEdit,
  showDay,
}: {
  item: PlanItem;
  tripId: string;
  onEdit: (item: PlanItem) => void;
  showDay?: boolean;
}) {
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const remove = useDeletePlanItem(tripId);
  const menuButton = useRef<HTMLButtonElement>(null);
  const start = hhmm(item.start_time);
  const end = hhmm(item.end_time);
  const details = [
    showDay ? dayTitle(item.day) : null,
    end ? `${start}–${end}` : null,
    item.place,
  ].filter(Boolean);

  return (
    <li className={styles.row}>
      <span className={styles.time}>
        {start || <span className={styles.anyTime}>Any time</span>}
      </span>
      <span className={styles.dot} aria-hidden="true" />
      <div className={styles.item}>
        <CategoryIcon category={item.category} />
        <div className={styles.itemText}>
          <span className={styles.itemTitle}>{item.title}</span>
          <span className={styles.itemMeta}>
            <span className="sr-only">{categoryLabel(item.category)}. </span>
            {details.join(" · ")}
          </span>
          {item.notes ? <span className={styles.itemNotes}>{item.notes}</span> : null}
        </div>
        <button
          ref={menuButton}
          type="button"
          className={styles.more}
          aria-label={`Options for ${item.title}`}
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
            if (returnFocus) menuButton.current?.focus();
          }}
          anchors={[menuButton]}
          label={`Options for ${item.title}`}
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
                onEdit(item);
              }}
            >
              <PencilIcon size={15} /> Edit
            </button>
            <button
              type="button"
              role="menuitem"
              className={styles.menuItem}
              data-danger
              onClick={() => {
                setMenu(false);
                setConfirm(true);
              }}
            >
              <TrashIcon size={15} /> Delete
            </button>
          </div>
        </Dropdown>
      </div>

      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete this activity?"
        subtitle={item.title}
        width={420}
        footer={
          <>
            <SecondaryButton onClick={() => setConfirm(false)}>Cancel</SecondaryButton>
            <button
              type="button"
              className={styles.danger}
              disabled={remove.isPending}
              onClick={() =>
                remove.mutate(item.id, {
                  onSuccess: () => {
                    setConfirm(false);
                    toast("Activity deleted");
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
          It will be removed from your plan. This can&apos;t be undone.
        </p>
      </Dialog>
    </li>
  );
}
