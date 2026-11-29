"use client";

import { useState, type ReactNode } from "react";
import { toast } from "@/shared/lib/toast";
import { Dialog } from "@/shared/ui/Dialog";
import { SecondaryButton } from "@/shared/ui/form";
import { GlobeIcon, LockIcon, UsersIcon } from "@/shared/ui/icons";
import { Switch } from "@/shared/ui/Switch";
import { useUpdateTrip, type Trip, type Visibility } from "../api/trips";
import { formatRange } from "../model/format";
import styles from "./settings.module.css";

const WHO: { value: Visibility; label: string; hint: string; icon: ReactNode }[] = [
  {
    value: "public",
    label: "Public",
    hint: "Anyone can see it on your profile.",
    icon: <GlobeIcon size={14} />,
  },
  {
    value: "followers",
    label: "Followers only",
    hint: "Only people who follow you can see it.",
    icon: <UsersIcon size={14} />,
  },
  {
    value: "private",
    label: "Private",
    hint: "Only you and your travel companions can see it.",
    icon: <LockIcon size={14} />,
  },
];

/**
 * board TripVisibility: who can see the trip, whether others may copy its itinerary, and
 * Delete trip. Nothing changes until Save. The owner's only.
 */
export function TripSettingsDialog({
  open,
  onClose,
  trip,
  onDelete,
}: {
  open: boolean;
  onClose: () => void;
  trip: Trip;
  /** Opens the Delete trip confirmation. */
  onDelete: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Trip settings"
      subtitle={
        trip.start_date && trip.end_date
          ? `${trip.title} · ${formatRange(trip.start_date, trip.end_date)}`
          : trip.title
      }
      width={540}
      footer={null}
    >
      {/* remounts on every open, so the choices start from the saved ones */}
      {open ? <SettingsForm trip={trip} onClose={onClose} onDelete={onDelete} /> : null}
    </Dialog>
  );
}

function SettingsForm({
  trip,
  onClose,
  onDelete,
}: {
  trip: Trip;
  onClose: () => void;
  onDelete: () => void;
}) {
  const update = useUpdateTrip(trip.id);
  const [visibility, setVisibility] = useState<Visibility>(trip.visibility);
  const [allowCopy, setAllowCopy] = useState(trip.allow_copy);
  const changed = visibility !== trip.visibility || allowCopy !== trip.allow_copy;

  const save = () => {
    if (!changed) {
      onClose();
      return;
    }
    update.mutate(
      { visibility, allow_copy: allowCopy },
      {
        onSuccess: () => {
          toast("Trip settings saved");
          onClose();
        },
        onError: (e) => toast(e.message),
      },
    );
  };

  return (
    <>
      <fieldset className={styles.group}>
        <legend className={styles.legend}>Who can see this trip</legend>
        <div role="radiogroup" aria-label="Who can see this trip" className={styles.options}>
          {WHO.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={visibility === o.value}
              className={styles.option}
              onClick={() => setVisibility(o.value)}
            >
              <span className={styles.radio} aria-hidden="true" />
              <span className={styles.optionText}>
                <strong>
                  {o.icon}
                  {o.label}
                </strong>
                <span>{o.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className={styles.toggles}>
        <Switch checked={allowCopy} onChange={setAllowCopy} className={styles.toggle}>
          <span className={styles.toggleText}>
            <strong>Let others copy the itinerary</strong>
            <span>Bookings and documents are never copied</span>
          </span>
        </Switch>
      </div>

      <div className={styles.danger}>
        <div className={styles.dangerText}>
          <strong>Delete trip</strong>
          <span>
            {trip.companions
              ? "Removes it for you and your companions"
              : "Removes it with its plan, bookings and documents"}
          </span>
        </div>
        <button type="button" className={styles.dangerButton} onClick={onDelete}>
          Delete
        </button>
      </div>

      <div className={styles.footer}>
        <SecondaryButton onClick={onClose} disabled={update.isPending}>
          Cancel
        </SecondaryButton>
        <button type="button" className={styles.save} onClick={save} disabled={update.isPending}>
          {update.isPending ? "Saving…" : "Save"}
        </button>
      </div>
    </>
  );
}
