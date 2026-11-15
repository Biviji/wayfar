"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "@/shared/lib/toast";
import { Dialog } from "@/shared/ui/Dialog";
import { Field, inputClassName, SecondaryButton } from "@/shared/ui/form";
import { CameraIcon, CloseIcon, PencilIcon } from "@/shared/ui/icons";
import { PlaceTag } from "@/shared/ui/PlaceTag";
import { photoSrc, useAddPhoto, useDeletePhoto, useSaveDay, type JournalDay } from "../api/journal";
import styles from "./journal.module.css";

const MAX_PHOTOS = 20;
const NOTE_MAX = 2000;
const MAX_BYTES = 20 * 1024 * 1024;
export const PHOTO_ACCEPT = "image/jpeg,image/png,.jpg,.jpeg,.png";
const isPhoto = (f: File) =>
  ["image/jpeg", "image/png"].includes(f.type) || /.(jpe?g|png)$/i.test(f.name);

interface Uploading {
  key: string;
  preview: string;
  progress: number;
  error?: string;
}

/**
 * wayfar trip-pages TripJournalEdit: a day's title, photos (they upload as soon as they're
 * picked or dropped), a note and the places (optional, with the day's plan as suggestions).
 */
export function EditDayDialog({
  tripId,
  day,
  heading,
  context,
  entry,
  suggestions,
  defaultTitle,
  open,
  onClose,
  initialFiles,
}: {
  tripId: string;
  day: string;
  /** "Day 2 · Fri, 13 March" */
  heading: string;
  /** "Japan Trip" */
  context: string;
  entry: JournalDay | undefined;
  /** Places from the day's plan. */
  suggestions: string[];
  defaultTitle: string;
  open: boolean;
  onClose: () => void;
  /** Photos picked with the day's "Add photos": they start uploading as the dialog opens. */
  initialFiles?: File[];
}) {
  const save = useSaveDay(tripId);
  const addPhoto = useAddPhoto(tripId);
  const removePhoto = useDeletePhoto(tripId);
  const [title, setTitle] = useState(entry?.title ?? defaultTitle);
  const [note, setNote] = useState(entry?.note ?? "");
  const [places, setPlaces] = useState<string[]>(entry?.places ?? []);
  const [typed, setTyped] = useState("");
  const [uploading, setUploading] = useState<Uploading[]>([]);
  const [dragging, setDragging] = useState(false);
  const started = useRef(false);

  const photos = entry?.photos ?? [];
  const count = photos.length + uploading.filter((u) => !u.error).length;

  const addFiles = (picked: File[]) => {
    const photos = picked.filter(isPhoto);
    if (photos.length < picked.length) toast("Only JPEG and PNG photos can be added.");
    const files = photos.filter((f) => f.size <= MAX_BYTES);
    if (files.length < photos.length) toast("That photo is over 20 MB. Choose a smaller one.");
    if (!files.length) return;
    const room = MAX_PHOTOS - count;
    if (room <= 0) {
      toast("A day can have up to 20 photos.");
      return;
    }
    for (const file of files.slice(0, room)) {
      const key = `${file.name}-${file.size}-${Math.random()}`;
      const preview = URL.createObjectURL(file);
      setUploading((u) => [...u, { key, preview, progress: 0 }]);
      // a promise per photo: mutate()'s own callbacks only fire for the last of several calls
      addPhoto
        .mutateAsync({
          day,
          file,
          onProgress: (p) =>
            setUploading((u) => u.map((x) => (x.key === key ? { ...x, progress: p } : x))),
        })
        .then(() => {
          // the saved photo shows from the journal; this placeholder goes
          setUploading((u) => u.filter((x) => x.key !== key));
          URL.revokeObjectURL(preview);
        })
        .catch((e: Error) =>
          setUploading((u) => u.map((x) => (x.key === key ? { ...x, error: e.message } : x))),
        );
    }
    if (files.length > room)
      toast(`Only ${room} more ${room === 1 ? "photo fits" : "photos fit"} on this day.`);
  };

  // photos picked with the day's "Add photos" start uploading straight away (once)
  useEffect(() => {
    if (started.current || !initialFiles?.length) return;
    started.current = true;
    addFiles(initialFiles);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as the dialog opens
  }, []);

  const addPlace = (name: string) => {
    const clean = name.trim().replace(/\s+/g, " ");
    if (!clean) return;
    if (!places.some((p) => p.toLowerCase() === clean.toLowerCase())) setPlaces([...places, clean]);
    setTyped("");
  };
  const fresh = suggestions.filter((s) => !places.some((p) => p.toLowerCase() === s.toLowerCase()));

  const onSave = () => {
    save.mutate(
      { day, title: title.trim() || null, note, places },
      {
        onSuccess: () => {
          toast("Day saved");
          onClose();
        },
        onError: (e) => toast(e.message),
      },
    );
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={heading}
      subtitle={context}
      icon={<PencilIcon size={18} />}
      width={620}
      footer={
        <>
          <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
          <button
            type="button"
            className={styles.primary}
            onClick={onSave}
            disabled={save.isPending}
          >
            {save.isPending ? "Saving…" : "Save day"}
          </button>
        </>
      }
    >
      <div className={styles.form}>
        <Field id="day-title" label="Title">
          <input
            id="day-title"
            className={inputClassName}
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            data-autofocus={initialFiles?.length ? undefined : ""}
          />
        </Field>

        <div className={styles.section}>
          <div className={styles.labelRow}>
            <span className={styles.label}>Photos</span>
            <span className={styles.muted}>
              {count} of {MAX_PHOTOS}
            </span>
          </div>
          <div
            className={styles.photoGrid}
            data-dragging={dragging || undefined}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              addFiles([...e.dataTransfer.files]);
            }}
          >
            {photos.map((p) => (
              <div key={p.id} className={styles.tile}>
                {/* eslint-disable-next-line @next/next/no-img-element -- private photos from our API */}
                <img src={photoSrc(p)} alt="" loading="lazy" />
                <button
                  type="button"
                  className={styles.tileRemove}
                  aria-label="Remove photo"
                  onClick={() => removePhoto.mutate(p.id)}
                >
                  <CloseIcon size={12} />
                </button>
              </div>
            ))}
            {uploading.map((u) => (
              <div key={u.key} className={styles.tile} data-uploading="">
                {/* eslint-disable-next-line @next/next/no-img-element -- a local preview */}
                <img src={u.preview} alt="" />
                <span className={styles.veil}>
                  {u.error ? (
                    <span className={styles.tileError}>{u.error}</span>
                  ) : (
                    <span className={styles.progress}>
                      <span style={{ width: `${Math.max(6, u.progress * 100)}%` }} />
                    </span>
                  )}
                </span>
                {u.error ? (
                  <button
                    type="button"
                    className={styles.tileRemove}
                    aria-label="Dismiss"
                    onClick={() => setUploading((x) => x.filter((y) => y.key !== u.key))}
                  >
                    <CloseIcon size={12} />
                  </button>
                ) : null}
              </div>
            ))}
            {count < MAX_PHOTOS ? (
              // a real file input under the tile: the click opens the picker itself (browsers ignore
              // a picker opened from code)
              <label className={styles.addTile}>
                <input
                  type="file"
                  accept={PHOTO_ACCEPT}
                  multiple
                  className="sr-only"
                  aria-label="Add photos"
                  onChange={(e) => {
                    addFiles([...(e.target.files ?? [])]);
                    e.target.value = "";
                  }}
                />
                <CameraIcon size={20} />
                Add
              </label>
            ) : null}
          </div>
        </div>

        <div className={styles.section}>
          <div className={styles.labelRow}>
            <label className={styles.label} htmlFor="day-note">
              Note
            </label>
            <span className={styles.muted}>
              {note.length} / {NOTE_MAX}
            </span>
          </div>
          <textarea
            id="day-note"
            className={styles.textarea}
            rows={4}
            maxLength={NOTE_MAX}
            value={note}
            placeholder="What happened today? Tips for the next traveller?"
            onChange={(e) => {
              setNote(e.target.value);
              // grows with the text
              e.target.style.height = "auto";
              e.target.style.height = `${e.target.scrollHeight + 2}px`;
            }}
          />
        </div>

        <div className={styles.section}>
          <div className={styles.labelRow}>
            <label className={styles.label} htmlFor="day-place">
              Places
            </label>
            <span className={styles.muted}>Optional</span>
          </div>
          <div className={styles.tagInput}>
            {places.map((p) => (
              <PlaceTag
                key={p}
                tone="blue"
                onRemove={() => setPlaces(places.filter((x) => x !== p))}
              >
                {p}
              </PlaceTag>
            ))}
            <input
              id="day-place"
              value={typed}
              maxLength={120}
              placeholder={places.length ? "Add another…" : "Add a place…"}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  addPlace(typed);
                } else if (e.key === "Backspace" && !typed && places.length) {
                  setPlaces(places.slice(0, -1));
                }
              }}
              onBlur={() => addPlace(typed)}
            />
          </div>
          {fresh.length ? (
            <div className={styles.suggest}>
              <span className={styles.muted}>From today&apos;s plan:</span>
              {fresh.map((s) => (
                <PlaceTag key={s} onAdd={() => addPlace(s)}>
                  {s}
                </PlaceTag>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </Dialog>
  );
}
