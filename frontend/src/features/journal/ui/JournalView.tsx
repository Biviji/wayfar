"use client";

import Link from "next/link";
import { useState } from "react";
import { todayIso, type IsoDate } from "@/shared/lib/dates";
import { CameraIcon, ChevronRightIcon, LockIcon, PencilIcon } from "@/shared/ui/icons";
import { PlaceTag } from "@/shared/ui/PlaceTag";
import { AlertIcon, Skeleton, SkeletonGroup, StatusScreen } from "@/shared/ui/states";
import { photoSrc, useJournal, type JournalDay } from "../api/journal";
import { dayState, shownDays, tripDays } from "../model/journal";
import { EditDayDialog, PHOTO_ACCEPT } from "./EditDayDialog";
import styles from "./journal.module.css";

const fmt = (d: IsoDate, o: Intl.DateTimeFormatOptions) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });

/** What the plan says about a day (titles and places), for titles and "from your plan". */
export interface PlanDay {
  title?: string;
  places: string[];
}

/**
 * wayfar trip-pages TripJournal: a row per day of the trip. Past and today's days open for a
 * note, photos and places; days ahead stay locked until they come.
 */
export function JournalView({
  tripId,
  tripTitle,
  start,
  end,
  plan,
  recapHref,
  published,
}: {
  tripId: string;
  /** Where the trip's recap is (others see the journal there once it's published). */
  recapHref: string | null;
  published: boolean;
  tripTitle: string;
  start: IsoDate;
  end: IsoDate;
  plan: Record<IsoDate, PlanDay>;
}) {
  const journal = useJournal(tripId);
  const [all, setAll] = useState(false);
  const [editing, setEditing] = useState<{ day: IsoDate; files?: File[]; n: number } | null>(null);
  const today = todayIso();

  if (journal.isPending) {
    return (
      <SkeletonGroup
        label="Loading the journal…"
        style={{ display: "flex", flexDirection: "column", gap: 12 }}
      >
        <Skeleton w="min(380px, 80%)" h={14} />
        <Skeleton h={420} r={14} />
      </SkeletonGroup>
    );
  }
  if (journal.isError) {
    return (
      <StatusScreen
        framed
        headingLevel={2}
        tone="danger"
        icon={<AlertIcon />}
        title="We couldn't load the journal"
        actions={[{ label: "Try again", onClick: () => void journal.refetch(), primary: true }]}
      >
        {journal.error.message}
      </StatusScreen>
    );
  }

  const days = tripDays(start, end);
  const entries = new Map(journal.data.map((e) => [e.day, e]));
  const shown = shownDays(days, today, all);
  const titleOf = (d: IsoDate, n: number) => entries.get(d)?.title || plan[d]?.title || `Day ${n}`;
  const editingN = editing ? days.indexOf(editing.day) + 1 : 0;

  return (
    <div className={styles.wrap}>
      <div className={styles.topLine}>
        <p className={styles.privacy}>
          <LockIcon size={14} />{" "}
          {published
            ? "The journal is published on the trip's page."
            : "Only you can see the journal until you publish it."}
        </p>
        {recapHref ? (
          <Link href={recapHref} className={styles.edit}>
            {published ? "View recap" : "Preview recap"} <ChevronRightIcon size={13} />
          </Link>
        ) : null}
      </div>

      <ol className={styles.card}>
        {shown.map((d) => {
          const n = days.indexOf(d) + 1;
          const entry = entries.get(d);
          const state = dayState(d, today, entry);
          const open = (files?: File[]) => setEditing({ day: d, files, n: Date.now() });
          return (
            <li
              key={d}
              className={styles.day}
              data-state={state}
              data-today={d === today || undefined}
            >
              <div className={styles.badge} aria-hidden="true">
                <span>Day {n}</span>
                <strong>{fmt(d, { day: "numeric" })}</strong>
                <span>{fmt(d, { weekday: "short" })}</span>
              </div>
              <div className={styles.body}>
                <div className={styles.titleRow}>
                  <h3 className={styles.title}>
                    <span className="sr-only">
                      Day {n}, {fmt(d, { weekday: "long", day: "numeric", month: "long" })}:{" "}
                    </span>
                    {titleOf(d, n)}
                  </h3>
                  {d === today ? <span className={styles.todayChip}>Today</span> : null}
                  {state === "done" ? (
                    <button type="button" className={styles.edit} onClick={() => open()}>
                      <PencilIcon size={13} /> Edit
                    </button>
                  ) : null}
                  {state === "upcoming" ? (
                    <LockIcon size={14} aria-hidden="true" className={styles.lock} />
                  ) : null}
                </div>

                {state === "upcoming" ? (
                  <p className={styles.muted}>
                    Opens on {fmt(d, { day: "numeric", month: "short" })}
                  </p>
                ) : state === "done" && entry ? (
                  <DoneDay entry={entry} />
                ) : (
                  <>
                    <p className={styles.muted}>
                      {d === today
                        ? "Nothing added yet. Add a few photos and a note while it's fresh."
                        : "Nothing added for this day yet. You can still fill it in."}
                    </p>
                    <div className={styles.actions}>
                      {/* a real file input: the click opens the picker itself */}
                      <label className={styles.primary}>
                        <input
                          type="file"
                          accept={PHOTO_ACCEPT}
                          multiple
                          className="sr-only"
                          onChange={(e) => {
                            const files = [...(e.target.files ?? [])];
                            e.target.value = "";
                            if (files.length) open(files);
                          }}
                        />
                        <CameraIcon size={14} /> Add photos
                      </label>
                      <button type="button" className={styles.secondary} onClick={() => open()}>
                        <PencilIcon size={13} /> Write a note
                      </button>
                    </div>
                    {plan[d]?.places.length ? (
                      <div className={styles.planPlaces}>
                        <span className={styles.muted}>Places from your plan</span>
                        <div className={styles.tags}>
                          {plan[d].places.map((p) => (
                            <PlaceTag key={p}>{p}</PlaceTag>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            </li>
          );
        })}
        {shown.length < days.length ? (
          <li className={styles.more}>
            <button type="button" onClick={() => setAll(true)}>
              Show all {days.length} days <ChevronRightIcon size={14} />
            </button>
          </li>
        ) : null}
      </ol>

      {editing ? (
        <EditDayDialog
          key={`${editing.day}-${editing.n}`}
          tripId={tripId}
          day={editing.day}
          heading={`Day ${editingN} · ${fmt(editing.day, { weekday: "short", day: "numeric", month: "long" })}`}
          context={tripTitle}
          entry={entries.get(editing.day)}
          suggestions={plan[editing.day]?.places ?? []}
          defaultTitle={plan[editing.day]?.title ?? ""}
          open
          initialFiles={editing.files}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  );
}

function DoneDay({ entry }: { entry: JournalDay }) {
  const shown = entry.photos.slice(0, 3);
  const more = entry.photos.length - shown.length;
  return (
    <>
      {entry.note ? <p className={styles.note}>{entry.note}</p> : null}
      {shown.length ? (
        <div className={styles.thumbs}>
          {shown.map((p, i) => (
            <div key={p.id} className={styles.thumb}>
              {/* eslint-disable-next-line @next/next/no-img-element -- private photos from our API */}
              <img src={photoSrc(p)} alt="" loading="lazy" />
              {i === shown.length - 1 && more > 0 ? (
                <span className={styles.moreOverlay}>+{more}</span>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
      {entry.places.length ? (
        <div className={styles.tags}>
          {entry.places.map((p) => (
            <PlaceTag key={p}>{p}</PlaceTag>
          ))}
        </div>
      ) : null}
    </>
  );
}
