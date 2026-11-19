"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { todayIso } from "@/shared/lib/dates";
import { toast } from "@/shared/lib/toast";
import { Dialog } from "@/shared/ui/Dialog";
import { Dropdown } from "@/shared/ui/Dropdown";
import { SecondaryButton } from "@/shared/ui/form";
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  CalendarIcon,
  CheckIcon,
  ChevronRightIcon,
  DocIcon,
  GripIcon,
  MoreIcon,
  PencilIcon,
  PlusIcon,
  TicketIcon,
  TrashIcon,
  UsersIcon,
} from "@/shared/ui/icons";
import { AlertIcon, Bone, SkeletonGroup, StatusScreen } from "@/shared/ui/states";
import { Stepper } from "@/shared/ui/Stepper";
import { useBookings } from "../api/bookings";
import {
  useDeletePlanItem,
  usePlanItems,
  useReorderPlanItems,
  useUpdatePlanItem,
  type PlanItem,
} from "../api/itinerary";
import { eventsOn, tripSteps, type DayEvent } from "../model/bookings";
import {
  byDay,
  categoryLabel,
  dayChip,
  dayTitle,
  hhmm,
  inPlanOrder,
  moveId,
  openingDay,
  spotToActivity,
  tripDays,
  type ActivityForm,
} from "../model/plan";
import { ActivityDialog } from "./ActivityDialog";
import { BookingIcon } from "./BookingIcon";
import { CategoryIcon } from "./CategoryIcon";
import type { MapSpot } from "@/shared/ui/MapView";
import { spotPlace, useCountryArea } from "../api/places";
import { RouteMap, type RouteStop } from "./RouteMap";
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
export function PlanView({
  trip,
  onAddDay,
  onSave,
}: {
  trip: PlanTrip;
  /** Adds a day at the end of the trip (the trips feature, composed by the page). */
  onAddDay?: () => Promise<unknown>;
  /** A new trip's last step: saves the planned trip (it leaves Drafts). */
  onSave?: () => Promise<unknown>;
}) {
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
  return (
    <Planner
      trip={trip}
      start={trip.startDate}
      end={trip.endDate}
      onAddDay={onAddDay}
      onSave={onSave}
    />
  );
}

function Planner({
  trip,
  start,
  end,
  onAddDay,
  onSave,
}: {
  trip: PlanTrip;
  start: string;
  end: string;
  onAddDay?: () => Promise<unknown>;
  onSave?: () => Promise<unknown>;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  async function saveTrip() {
    if (!onSave) return;
    setSaving(true);
    try {
      await onSave();
      toast("Trip saved", { afterNavigation: true });
      router.push(`${tripHref}/travel`);
    } catch {
      setSaving(false);
      toast("Couldn't save the trip. Try again.");
    }
  }
  const items = usePlanItems(trip.id);
  const bookings = useBookings(trip.id);
  const days = useMemo(() => tripDays(start, end), [start, end]);
  const grouped = useMemo(() => byDay(items.data ?? []), [items.data]);

  // the chosen day lives in the URL, so a reload or a shared link opens the same day;
  // without one, the plan opens on the next day to fill in (once the plan has loaded)
  const today = todayIso();
  const fallback = items.isSuccess
    ? openingDay(days, (d) => grouped.has(d), today)
    : days.includes(today)
      ? today
      : days[0];
  const asked = params.get("day");
  const day = asked && days.includes(asked) ? asked : fallback;
  // the browser's own history API: Next keeps useSearchParams in sync with it, so switching
  // days is instant (router.replace would ask the server to render the page again)
  const selectDay = (d: string) => window.history.replaceState(null, "", `?day=${d}`);
  // keep the opening day once chosen: adding to it mustn't move the page to the next one
  useEffect(() => {
    if (!asked && items.isSuccess) selectDay(day);
  }, [asked, items.isSuccess, day]);

  const [dialog, setDialog] = useState<{
    open: boolean;
    item: PlanItem | null;
    /** A new activity started from the map: the sight's name and pin. */
    prefill?: Partial<ActivityForm>;
  }>({
    open: false,
    item: null,
  });
  const openAdd = () => setDialog({ open: true, item: null });
  /** A place picked on the map; a dropped pin first gets the address there. */
  async function addFromMap(spot: MapSpot) {
    const prefill = { ...spotToActivity(spot), ...(await spotPlace(spot)) };
    setDialog({ open: true, item: null, prefill });
  }
  const openEdit = (item: PlanItem) => setDialog({ open: true, item });

  const outside = (items.data ?? []).filter((i) => !days.includes(i.day));
  const plannedDays = days.filter((d) => grouped.has(d)).length;
  const index = days.indexOf(day);
  const tripHref = `/trips/${encodeURIComponent(trip.id)}`;

  // everything on the day in one timeline: bookings from Organize and the planned activities
  const timeline: Entry[] = [
    ...eventsOn(bookings.data ?? [], day).map((event) => ({
      kind: "booking" as const,
      key: event.key,
      time: event.time,
      event,
    })),
    ...(grouped.get(day) ?? []).map((item) => ({
      kind: "item" as const,
      key: item.id,
      time: hhmm(item.start_time),
      item,
    })),
  ].sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
  // numbered in the day's order (1 = first stop of the day); every activity with a place is
  // on the map (those without a pin are listed as "not on the map"), and so are the day's
  // bookings whose place was chosen on the map: the hotel to check in or out, a ticket's venue
  const booked = eventsOn(bookings.data ?? [], day).filter(
    (e) => (e.kind === "stay" || e.kind === "ticket") && e.lat != null && e.lng != null,
  );
  const stops = inPlanOrder<Omit<RouteStop, "n">>(
    [
      // checking out starts the day, checking in ends it (when they have no time)
      ...booked.filter((e) => e.key.endsWith("-out")).map(bookedStop),
      ...(grouped.get(day) ?? []).map((i) => ({
        key: i.id,
        place: i.place,
        title: i.title,
        time: hhmm(i.start_time),
        category: i.category,
        lat: i.lat,
        lng: i.lng,
      })),
      ...booked.filter((e) => !e.key.endsWith("-out")).map(bookedStop),
    ],
    (s) => s.time,
  ).map((s, index) => ({ ...s, n: index + 1 }));
  const area = useCountryArea(trip.destination, trip.destinationName);

  // reordering the day: drag a row, or Move earlier / later in its menu
  const reorder = useReorderPlanItems(trip.id);
  const update = useUpdatePlanItem(trip.id);
  const remove = useDeletePlanItem(trip.id);
  const dayIds = (grouped.get(day) ?? []).map((i) => i.id);
  type Drag = { id: string; over?: { id: string; where: "before" | "after" } } | null;
  const [drag, setDragState] = useState<Drag>(null);
  const dragNow = useRef<Drag>(null);
  const setDrag = (next: Drag) => {
    dragNow.current = next;
    setDragState(next);
  };
  function applyOrder(ids: string[]) {
    if (ids.join() === dayIds.join()) return;
    reorder.mutate(
      { day, ids },
      {
        onError: (e) => toast(e instanceof Error ? e.message : "We couldn't reorder the day"),
      },
    );
  }
  const rowOrder = (id: string) => {
    const index = dayIds.indexOf(id);
    return {
      index,
      count: dayIds.length,
      move: (step: -1 | 1) => {
        const target = dayIds[index + step];
        if (target) applyOrder(moveId(dayIds, id, target, step < 0 ? "before" : "after"));
      },
      dragging: drag?.id === id,
      drop: drag && drag.id !== id && drag.over?.id === id ? drag.over.where : undefined,
      dragStart: () => setDrag({ id }),
      dragOver: (target: string, where: "before" | "after") => {
        const d = dragNow.current;
        if (d && (d.over?.id !== target || d.over.where !== where))
          setDrag({ ...d, over: { id: target, where } });
      },
      dragEnd: (commit: boolean) => {
        const d = dragNow.current;
        setDrag(null);
        if (commit && d?.over?.id && d.over.id !== d.id) {
          applyOrder(moveId(dayIds, d.id, d.over.id, d.over.where));
        }
      },
    };
  };
  const chip = dayChip(day);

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

      <div className={`${styles.layout} ${styles.planLayout}`} data-step-content>
        <div className={styles.main}>
          <DayStrip
            days={days}
            day={day}
            grouped={grouped}
            onSelect={selectDay}
            onAddDay={onAddDay}
          />

          <section
            className={`${styles.card} ${styles.dayCard}`}
            aria-labelledby="plan-day-title"
            id="plan-day"
            aria-busy={items.isPending || undefined}
          >
            <div className={styles.dayHead}>
              <h2 id="plan-day-title" className={styles.dayTitle}>
                {dayTitle(day)}
              </h2>
              <DayMenu onAdd={openAdd} organizeHref={`${tripHref}/organize`} />
              <span className={styles.dayOf}>
                Day {index + 1} of {days.length}
              </span>
            </div>

            {items.isPending || bookings.isPending ? (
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
            ) : timeline.length === 0 ? (
              <div className={styles.empty}>
                <p className={styles.emptyTitle}>Nothing planned for this day yet</p>
                <p className={styles.muted}>
                  Add places to visit, meals, transfers or free time. Times are optional.
                </p>
              </div>
            ) : (
              <ol className={`${styles.list} ${styles.timeline}`}>
                {timeline.map((e) =>
                  e.kind === "booking" ? (
                    <BookingRow key={e.key} event={e.event} organizeHref={`${tripHref}/organize`} />
                  ) : (
                    <PlanRow
                      key={e.key}
                      item={e.item}
                      tripId={trip.id}
                      onEdit={openEdit}
                      order={rowOrder(e.item.id)}
                    />
                  ),
                )}
              </ol>
            )}

            {items.isSuccess ? (
              <button
                type="button"
                className={styles.addButton}
                // under the timeline it lines up with the rows; under the empty day, full width
                data-indent={timeline.length > 0 || undefined}
                onClick={openAdd}
              >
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
          <RouteMap
            stops={stops}
            dayLabel={`${chip.weekday}, ${chip.date}`}
            area={area.data}
            country={trip.destination}
            onPick={(spot) => void addFromMap(spot)}
            onOpenBooking={() => router.push(`${tripHref}/organize`)}
            onEditStop={(id) => {
              const found = (items.data ?? []).find((i) => i.id === id);
              if (found) openEdit(found);
            }}
            onAdd={openAdd}
            onSetPlace={(id, spot) =>
              void spotPlace(spot).then(({ place, pin }) => {
                const found = (items.data ?? []).find((i) => i.id === id);
                update.mutate(
                  { id, place, lat: pin.lat, lng: pin.lng, place_id: pin.placeId },
                  {
                    onSuccess: () => toast(`${found?.title ?? "Activity"}: place set to ${place}`),
                    onError: (e) =>
                      toast(e instanceof Error ? e.message : "We couldn't change the place"),
                  },
                );
              })
            }
            onDeleteStop={(id) => {
              const found = (items.data ?? []).find((i) => i.id === id);
              remove.mutate(id, {
                onSuccess: () => toast(`Deleted ${found?.title ?? "the activity"}`),
                onError: (e) => toast(e instanceof Error ? e.message : "We couldn't delete it"),
              });
            }}
            onRemovePlace={(id) => {
              const found = (items.data ?? []).find((i) => i.id === id);
              update.mutate(
                { id, place: null, lat: null, lng: null, place_id: null },
                {
                  onSuccess: () => toast(`Place removed from ${found?.title ?? "the activity"}`),
                  onError: (e) =>
                    toast(e instanceof Error ? e.message : "We couldn't remove the place"),
                },
              );
            }}
          />
          <section className={`${styles.card} ${styles.tripCard}`}>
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
            <p className={styles.sideDates}>{trip.dates}</p>
            <div className={styles.sideRow}>
              <span className={styles.sideMeta}>
                <UsersIcon size={15} /> Just you
              </span>
              <Link href={tripHref} className={styles.inlineLink}>
                View details
              </Link>
            </div>
            <nav aria-label="Trip" className={styles.sideNav}>
              <span className={styles.sideLink} aria-current="page">
                <CalendarIcon size={16} />
                <span className={styles.sideLinkText}>Itinerary</span>
                <span className={styles.sideLinkMeta}>
                  {plannedDays} / {days.length} days
                </span>
                <ChevronRightIcon size={14} />
              </span>
              <Link href={`${tripHref}/organize`} className={styles.sideLink}>
                <TicketIcon size={16} />
                <span className={styles.sideLinkText}>Bookings</span>
                <ChevronRightIcon size={14} />
              </Link>
              <Link href={tripHref} className={styles.sideLink}>
                <DocIcon size={16} />
                <span className={styles.sideLinkText}>Documents and entry</span>
                <ChevronRightIcon size={14} />
              </Link>
              <Link href={`${tripHref}/edit`} className={styles.sideLink}>
                <PencilIcon size={16} />
                <span className={styles.sideLinkText}>Notes and sharing</span>
                <ChevronRightIcon size={14} />
              </Link>
            </nav>
          </section>
          {onSave ? (
            <button
              type="button"
              className={styles.continue}
              onClick={() => void saveTrip()}
              disabled={saving}
            >
              {saving ? "Saving…" : "Save trip"} <CheckIcon size={15} />
            </button>
          ) : (
            <Link href={`${tripHref}/travel`} className={styles.continue}>
              Continue <ArrowRightIcon size={15} />
            </Link>
          )}
        </aside>
      </div>

      <ActivityDialog
        open={dialog.open}
        onClose={() => setDialog((d) => ({ ...d, open: false }))}
        tripId={trip.id}
        tripTitle={trip.title}
        country={trip.destination}
        days={days}
        day={day}
        item={dialog.item}
        prefill={dialog.prefill}
        planItems={items.data ?? []}
        area={area.data}
        onSaved={(saved) => {
          if (saved !== day && days.includes(saved)) selectDay(saved);
        }}
      />
    </div>
  );
}

type Entry =
  | { kind: "booking"; key: string; time: string; event: DayEvent }
  | { kind: "item"; key: string; time: string; item: PlanItem };

/* ---------------- the day's "…" menu ---------------- */

function DayMenu({ onAdd, organizeHref }: { onAdd: () => void; organizeHref: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={button}
        type="button"
        className={styles.more}
        aria-label="Day options"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <MoreIcon size={16} />
      </button>
      <Dropdown
        open={open}
        onClose={(returnFocus) => {
          setOpen(false);
          if (returnFocus) button.current?.focus();
        }}
        anchors={[button]}
        label="Day options"
        width={200}
      >
        <div role="menu" className={styles.menu}>
          <button
            type="button"
            role="menuitem"
            data-autofocus
            className={styles.menuItem}
            onClick={() => {
              setOpen(false);
              onAdd();
            }}
          >
            <PlusIcon size={15} /> Add activity
          </button>
          <Link href={organizeHref} role="menuitem" className={styles.menuItem}>
            <TicketIcon size={15} /> Edit bookings
          </Link>
        </div>
      </Dropdown>
    </>
  );
}

/* ---------------- a booking on the timeline (from Organize) ---------------- */

function BookingRow({ event, organizeHref }: { event: DayEvent; organizeHref: string }) {
  return (
    <li className={styles.row}>
      <span className={styles.time}>
        {event.time || <span className={styles.anyTime}>Any time</span>}
      </span>
      <span className={styles.dot} aria-hidden="true" />
      <div className={styles.item}>
        {/* the whole booking opens it in Organize, where bookings are edited */}
        <Link href={organizeHref} className={styles.itemOpen}>
          <BookingIcon kind={event.kind} size={16} />
          <span className={styles.itemText}>
            <span className="sr-only">Edit in your bookings: </span>
            <span className={styles.itemTitle}>{event.title}</span>
            {event.detail ? <span className={styles.itemMeta}>{event.detail}</span> : null}
          </span>
        </Link>
        <Link
          href={organizeHref}
          className={styles.more}
          aria-label={`Edit ${event.title} in your bookings`}
          tabIndex={-1}
        >
          <PencilIcon size={14} />
        </Link>
      </div>
    </li>
  );
}

/* ---------------- the day strip ---------------- */

function DayStrip({
  days,
  day,
  grouped,
  onSelect,
  onAddDay,
}: {
  days: string[];
  day: string;
  grouped: Map<string, PlanItem[]>;
  onSelect: (day: string) => void;
  onAddDay?: () => Promise<unknown>;
}) {
  const index = days.indexOf(day);
  const strip = useRef<HTMLDivElement>(null);
  const [adding, setAdding] = useState(false);
  const select = (d: string) => {
    onSelect(d);
    // keep the chosen day in view when the arrow moves past the edge
    requestAnimationFrame(() =>
      strip.current
        ?.querySelector(`[data-day="${d}"]`)
        ?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" }),
    );
  };
  const last = index >= days.length - 1;
  return (
    <nav className={styles.stripRow} aria-label="Trip days">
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
        aria-label={last ? "Back to the first day" : "Next day"}
        onClick={() => select(days[last ? 0 : index + 1])}
      >
        <ChevronRightIcon size={14} style={last ? { transform: "rotate(180deg)" } : undefined} />
      </button>
      {onAddDay ? (
        <button
          type="button"
          className={styles.addDay}
          disabled={adding}
          onClick={async () => {
            setAdding(true);
            try {
              await onAddDay();
              toast("Day added to the trip");
            } catch (e) {
              toast(e instanceof Error ? e.message : "We couldn't add a day");
            } finally {
              setAdding(false);
            }
          }}
        >
          <PlusIcon size={14} /> {adding ? "Adding…" : "Add day"}
        </button>
      ) : null}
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

interface RowOrder {
  index: number;
  count: number;
  move: (step: -1 | 1) => void;
  dragging: boolean;
  /** A dragged row would land before or after this one. */
  drop?: "before" | "after";
  dragStart: () => void;
  /** The dragged row would land before or after the row `target` ("": where it was). */
  dragOver: (target: string, where: "before" | "after") => void;
  /** Let go (`commit`) or Esc. */
  dragEnd: (commit: boolean) => void;
}

/** How far the pointer moves before a press on the card becomes a drag (a click opens it). */
const DRAG_START = 6;

/**
 * Drag a card by any part of it (the card is a button, which the browser's own drag and drop
 * can't start from, so this follows the pointer itself). The card moves with the pointer,
 * kept inside the day's list; the row it would land by shows a line.
 */
function useCardDrag(order: RowOrder | undefined) {
  const row = useRef<HTMLLIElement>(null);
  /** A drag just ended: the click that follows the release must not open the card. */
  const dragged = useRef(false);

  function onPointerDown(e: ReactPointerEvent<HTMLElement>) {
    const li = row.current;
    const list = li?.closest("ol");
    if (!order || order.count < 2 || !li || !list) return;
    // touch scrolls the page (it uses Move earlier / later); the "…" menu is its own button
    if (e.button !== 0 || e.pointerType === "touch") return;
    if ((e.target as HTMLElement).closest("[data-no-drag]")) return;

    const startY = e.clientY;
    // where everything was when the press started (the cards move, the slots don't)
    const rows = [...list.querySelectorAll<HTMLElement>("li[data-reorder]")];
    const cards = rows.map((r) => r.querySelector<HTMLElement>("[data-card]")!);
    const boxes = cards.map((c) => c.getBoundingClientRect());
    const from = rows.indexOf(li);
    const listBox = list.getBoundingClientRect();
    const own = boxes[from];
    // how far a card slides to make room: the dragged card's height plus the gap
    const gap = boxes.length > 1 ? boxes[1].top - boxes[0].bottom : 0;
    const step = own.height + Math.max(0, gap);
    let dragging = false;

    const move = (ev: PointerEvent) => {
      const dy = ev.clientY - startY;
      if (!dragging) {
        if (Math.abs(dy) < DRAG_START) return;
        dragging = true;
        order.dragStart();
        document.body.dataset.reordering = "";
      }
      ev.preventDefault();
      // the card follows the pointer, but stays inside the list
      const shift = Math.max(listBox.top - own.top, Math.min(listBox.bottom - own.bottom, dy));
      cards[from].style.transform = `translateY(${shift}px)`;
      // where it would land: past the middle of the cards it has been dragged over
      const middle = own.top + own.height / 2 + shift;
      let to = from;
      boxes.forEach((b, k) => {
        const mid = b.top + b.height / 2;
        if (k > from && middle >= mid) to = Math.max(to, k);
        if (k < from && middle <= mid) to = Math.min(to, k);
      });
      // the cards in between slide over to make room
      cards.forEach((c, k) => {
        if (k === from) return;
        const by =
          from < to && k > from && k <= to ? -step : to < from && k >= to && k < from ? step : 0;
        c.style.transform = by ? `translateY(${by}px)` : "";
      });
      const target = rows[to]?.dataset.id;
      if (to !== from && target) order.dragOver(target, to > from ? "after" : "before");
      else order.dragOver("", "before");
    };
    const finish = (commit: boolean) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      for (const c of cards) c.style.transform = "";
      delete document.body.dataset.reordering;
      if (!dragging) return;
      dragged.current = true;
      setTimeout(() => (dragged.current = false), 0);
      order.dragEnd(commit);
    };
    const up = () => finish(true);
    const cancel = () => finish(false);
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape" || !dragging) return;
      ev.preventDefault();
      ev.stopPropagation();
      finish(false);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key, true);
  }

  return { row, dragged, onPointerDown };
}

function PlanRow({
  item,
  tripId,
  onEdit,
  showDay,
  order,
}: {
  item: PlanItem;
  tripId: string;
  onEdit: (item: PlanItem) => void;
  showDay?: boolean;
  /** Moving it in the day: drag and drop, or Move earlier / later. */
  order?: RowOrder;
}) {
  const { row: rowRef, dragged, onPointerDown: startCardDrag } = useCardDrag(order);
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
    <li
      ref={rowRef}
      className={styles.row}
      data-id={item.id}
      data-reorder={order && order.count > 1 ? "" : undefined}
      data-dragging={order?.dragging || undefined}
      data-drop={order?.drop}
    >
      <span className={styles.time}>
        {start || <span className={styles.anyTime}>Any time</span>}
      </span>
      <span className={styles.dot} aria-hidden="true" />
      <div className={styles.item} data-card onPointerDown={startCardDrag}>
        {order && order.count > 1 ? (
          // a hint that the card can be dragged (by any part of it)
          <span className={styles.grip} aria-hidden="true">
            <GripIcon size={14} />
          </span>
        ) : null}
        {/* the activity itself opens Edit; the "…" menu keeps Edit and Delete */}
        <button
          type="button"
          className={styles.itemOpen}
          onClick={() => {
            if (!dragged.current) onEdit(item);
          }}
        >
          <CategoryIcon category={item.category} />
          <span className={styles.itemText}>
            <span className="sr-only">Edit: </span>
            <span className={styles.itemTitle}>{item.title}</span>
            <span className={styles.itemMeta}>
              <span className="sr-only">{categoryLabel(item.category)}. </span>
              {details.join(" · ")}
            </span>
            {item.notes ? <span className={styles.itemNotes}>{item.notes}</span> : null}
          </span>
        </button>
        <button
          ref={menuButton}
          type="button"
          className={styles.more}
          data-no-drag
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
            {order && order.count > 1 ? (
              <>
                <button
                  type="button"
                  role="menuitem"
                  className={styles.menuItem}
                  disabled={order.index === 0}
                  onClick={() => {
                    setMenu(false);
                    order.move(-1);
                  }}
                >
                  <ArrowUpIcon size={15} /> Move earlier
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={styles.menuItem}
                  disabled={order.index === order.count - 1}
                  onClick={() => {
                    setMenu(false);
                    order.move(1);
                  }}
                >
                  <ArrowDownIcon size={15} /> Move later
                </button>
              </>
            ) : null}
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

/** A booking on the day's route: a hotel's check-in or check-out, a ticket's venue. */
const bookedStop = (e: DayEvent): Omit<RouteStop, "n"> => ({
  key: e.key,
  title: e.title,
  time: e.time,
  place: e.detail || null,
  lat: e.lat,
  lng: e.lng,
  booking: e.kind === "stay" ? "stay" : "ticket",
});
