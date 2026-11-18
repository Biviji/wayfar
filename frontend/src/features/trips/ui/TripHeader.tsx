"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { daysInclusive, todayIso } from "@/shared/lib/dates";
import { toast } from "@/shared/lib/toast";
import { CountryFlag } from "@/shared/ui/CountryFlag";
import { Dialog } from "@/shared/ui/Dialog";
import { SecondaryButton } from "@/shared/ui/form";
import {
  ArrowLeftIcon,
  CalendarIcon,
  CheckIcon,
  ImageIcon,
  LinkIcon,
  LockIcon,
  PencilIcon,
  PinIcon,
  ShareIcon,
  TrashIcon,
  UsersIcon,
} from "@/shared/ui/icons";
import {
  useDeleteTrip,
  useRemoveTripCover,
  useSetTripCover,
  useUpdateTrip,
  type Trip,
  type Visibility,
} from "../api/trips";
import { countdown, formatRange, plural, tripCover, VISIBILITY } from "../model/format";
import styles from "./tripHeader.module.css";

/** The ?dialog= the header opens (deep-linkable, closes with Back). */
type HeaderDialog = "share" | "delete" | "cover";

/**
 * wayfar trip-pages TripHeader: back link, cover photo with the trip's status, title and meta,
 * then Share / Edit trip / Delete. Shown once above the trip's tabs.
 */
export function TripHeader({
  trip,
  deleteLines,
  shareUrl,
  nav,
}: {
  trip: Trip;
  /** What deleting removes ("Itinerary: 15 days, 42 activities"). */
  deleteLines: string[];
  /** The trip's address for others (on your profile), once you're known. */
  shareUrl: string | null;
  /** The trip's tabs, on the same line as the actions. */
  nav?: ReactNode;
}) {
  const photo = tripCover(trip);
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const dialog = params.get("dialog") as HeaderDialog | null;
  // opened from here: Back closes it; opened from a link: close by dropping the parameter
  const pushed = useRef(false);

  const open = (d: HeaderDialog) => {
    const q = new URLSearchParams(params);
    q.set("dialog", d);
    pushed.current = true;
    router.push(`${pathname}?${q}`, { scroll: false });
  };
  const close = () => {
    if (pushed.current) {
      pushed.current = false;
      router.back();
      return;
    }
    const q = new URLSearchParams(params);
    q.delete("dialog");
    const rest = q.toString();
    router.replace(rest ? `${pathname}?${rest}` : pathname, { scroll: false });
  };

  const status =
    trip.state === "ongoing" && trip.start_date
      ? `Travelling now · Day ${dayNumber(trip.start_date)}`
      : trip.state === "upcoming" && trip.start_date
        ? countdown(trip.start_date)
        : trip.state === "past"
          ? "Completed"
          : "Draft";

  return (
    <header className={styles.header}>
      <Link href="/trips" className={styles.back}>
        <ArrowLeftIcon size={14} /> My trips
      </Link>

      <div
        className={styles.cover}
        data-photo={photo ? "" : undefined}
        style={
          photo
            ? { backgroundImage: `url(${photo.src})`, backgroundPosition: photo.focus }
            : undefined
        }
      >
        <div className={styles.coverText}>
          <div className={styles.coverChips}>
            <span className={styles.flagChip}>
              <CountryFlag code={trip.destination} width={24} />
            </span>
            <span className={styles.statusChip}>{status}</span>
            <span className={styles.ghostChip}>
              {trip.visibility === "private" ? <LockIcon size={11} /> : null}
              {VISIBILITY[trip.visibility].label}
            </span>
          </div>
          <h1 className={styles.title}>{trip.title}</h1>
          <p className={styles.meta}>
            <span>
              <CalendarIcon size={14} />
              {trip.start_date && trip.end_date
                ? `${formatRange(trip.start_date, trip.end_date)} · ${plural(trip.days ?? 0, "day")}`
                : "No dates yet"}
            </span>
            <span>
              <PinIcon size={14} />
              {trip.destination_name}
            </span>
            <span>
              <UsersIcon size={14} />
              {trip.is_mine ? "You" : "Shared with you"}
            </span>
          </p>
        </div>
        {/* actions on the whole trip sit on the trip itself, apart from each tab's own */}
        {trip.is_mine ? (
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.button}
              aria-label="Change cover"
              title="Change cover"
              onClick={() => open("cover")}
            >
              <ImageIcon size={15} />
              <span className={styles.label}>Cover</span>
            </button>
            <button
              type="button"
              className={styles.button}
              aria-label="Share"
              onClick={() => open("share")}
            >
              <ShareIcon size={15} />
              <span className={styles.label}>Share</span>
            </button>
            <Link href={`/trips/${trip.id}/edit`} className={styles.button} aria-label="Edit trip">
              <PencilIcon size={15} />
              <span className={styles.label}>Edit trip</span>
            </Link>
            <button
              type="button"
              className={styles.button}
              data-danger=""
              onClick={() => open("delete")}
              aria-label="Delete trip"
              title="Delete trip"
            >
              <TrashIcon size={16} />
            </button>
          </div>
        ) : null}
      </div>

      <div className={styles.row}>{nav}</div>

      {trip.is_mine ? (
        <>
          <ShareTripDialog
            open={dialog === "share"}
            onClose={close}
            trip={trip}
            shareUrl={shareUrl}
          />
          <CoverDialog open={dialog === "cover"} onClose={close} trip={trip} />
          <DeleteTripDialog
            open={dialog === "delete"}
            onClose={close}
            trip={trip}
            lines={deleteLines}
          />
        </>
      ) : null}
    </header>
  );
}

/** Which day of the trip today is (1 = the first day). */
const dayNumber = (start: string) => daysInclusive(start, todayIso());

/** Share: who can see the trip, and its link for them. */
function ShareTripDialog({
  open,
  onClose,
  trip,
  shareUrl,
}: {
  open: boolean;
  onClose: () => void;
  trip: Trip;
  shareUrl: string | null;
}) {
  const update = useUpdateTrip(trip.id);
  const [copied, setCopied] = useState(false);
  const choose = (v: Visibility) => {
    if (v === trip.visibility) return;
    update.mutate(
      { visibility: v },
      { onError: (e) => toast(e instanceof Error ? e.message : "We couldn't change who sees it") },
    );
  };
  const copy = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    toast("Link copied");
    window.setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Share “${trip.title}”`}
      subtitle="Choose who can see this trip on your profile."
      icon={<ShareIcon size={18} />}
      width={480}
    >
      <div className={styles.share}>
        <div role="radiogroup" aria-label="Who can see it" className={styles.options}>
          {(Object.keys(VISIBILITY) as Visibility[]).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={trip.visibility === v}
              className={styles.option}
              disabled={update.isPending}
              onClick={() => choose(v)}
            >
              <span className={styles.radio} aria-hidden="true" />
              <span>
                <strong>{VISIBILITY[v].label}</strong>
                <span>{VISIBILITY[v].hint}</span>
              </span>
            </button>
          ))}
        </div>
        {trip.visibility === "private" ? (
          <p className={styles.hint}>
            A private trip has no link to share. Make it visible to followers or everyone first.
          </p>
        ) : (
          <button
            type="button"
            className={styles.copy}
            onClick={() => void copy()}
            disabled={!shareUrl}
          >
            {copied ? <CheckIcon size={16} /> : <LinkIcon size={16} />}
            {copied ? "Copied" : "Copy link"}
          </button>
        )}
      </div>
    </Dialog>
  );
}

const COVER_MAX_BYTES = 10 * 1024 * 1024;
const COVER_ACCEPT = "image/jpeg,image/png,.jpg,.jpeg,.png";

/** The trip's cover: your own photo (uploads straight away) or the destination's default. */
function CoverDialog({ open, onClose, trip }: { open: boolean; onClose: () => void; trip: Trip }) {
  const set = useSetTripCover(trip.id);
  const remove = useRemoveTripCover(trip.id);
  const [progress, setProgress] = useState<number | null>(null);
  const busy = set.isPending || remove.isPending;
  const own = !!trip.cover_url;
  const photo = tripCover(trip);
  const percent = progress === null ? null : Math.round(progress * 100);

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type) && !/\.(jpe?g|png)$/i.test(file.name)) {
      toast("Choose a JPEG or PNG photo.");
      return;
    }
    if (file.size > COVER_MAX_BYTES) {
      toast("That photo is over 10 MB. Choose a smaller one.");
      return;
    }
    setProgress(0);
    set.mutate(
      { file, onProgress: setProgress },
      {
        onSuccess: () => toast("Cover photo saved"),
        onError: (e) => toast(e.message),
        onSettled: () => setProgress(null),
      },
    );
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Cover photo"
      subtitle={
        own
          ? "Your own photo is on this trip."
          : `Showing a photo of ${trip.destination_name}. Use one of your own instead.`
      }
      icon={<ImageIcon size={18} />}
      width={520}
      footer={
        <>
          {own ? (
            <SecondaryButton
              onClick={() =>
                remove.mutate(undefined, {
                  onSuccess: () => toast("Back to the default cover"),
                  onError: (e) => toast(e.message),
                })
              }
              disabled={busy}
            >
              {remove.isPending ? "Removing…" : "Use the default photo"}
            </SecondaryButton>
          ) : null}
          {/* a real file input inside the label: the click opens the picker itself */}
          <label className={styles.coverUpload} data-busy={busy || undefined}>
            <input
              type="file"
              accept={COVER_ACCEPT}
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {percent !== null ? `Uploading… ${percent}%` : own ? "Change photo" : "Upload photo"}
          </label>
        </>
      }
    >
      <div
        className={styles.coverPreview}
        style={
          photo
            ? { backgroundImage: `url(${photo.src})`, backgroundPosition: photo.focus }
            : undefined
        }
        role="img"
        aria-label={own ? "Your cover photo" : `Default photo of ${trip.destination_name}`}
      >
        {percent !== null ? (
          <span className={styles.coverProgress} aria-live="polite">
            {percent}%
          </span>
        ) : null}
      </div>
      <p className={styles.hint}>
        A wide landscape photo looks best. Others see it wherever they can see this trip.
      </p>
    </Dialog>
  );
}

/** wayfar trip-pages TripDelete: what goes, then Delete trip. */
function DeleteTripDialog({
  open,
  onClose,
  trip,
  lines,
}: {
  open: boolean;
  onClose: () => void;
  trip: Trip;
  lines: string[];
}) {
  const remove = useDeleteTrip();
  const router = useRouter();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Delete ${trip.title}?`}
      subtitle={
        trip.visibility === "private"
          ? "This can't be undone."
          : "This can't be undone. It also disappears from your profile."
      }
      icon={
        <span className={styles.trashBadge}>
          <TrashIcon size={18} />
        </span>
      }
      width={480}
      footer={
        <>
          <SecondaryButton onClick={onClose} disabled={remove.isPending}>
            Cancel
          </SecondaryButton>
          <button
            type="button"
            className={styles.deleteButton}
            disabled={remove.isPending}
            onClick={() =>
              remove.mutate(trip.id, {
                onSuccess: () => {
                  toast("Trip deleted", { afterNavigation: true });
                  router.replace("/trips");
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
      <div className={styles.goes}>
        <p>This will delete:</p>
        <ul>
          {lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </div>
    </Dialog>
  );
}
