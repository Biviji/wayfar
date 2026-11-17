"use client";

import { useState } from "react";
import { toast } from "@/shared/lib/toast";
import { Avatar } from "@/shared/ui/Avatar";
import { useRemoveAvatar, useSetAvatar, type Profile } from "../api/people";
import { CameraIcon } from "./peopleIcons";
import styles from "./people.module.css";

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,.jpg,.jpeg,.png";

/**
 * Your profile photo: pick one (it uploads straight away and is cropped square) or remove it.
 * The photo itself is a picker too. The server checks the file again and strips everything
 * but the picture.
 */
export function AvatarPicker({ profile }: { profile: Profile }) {
  const set = useSetAvatar();
  const remove = useRemoveAvatar();
  const [progress, setProgress] = useState<number | null>(null);
  const busy = set.isPending || remove.isPending;
  const has = !!profile.avatar_url;

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type) && !/\.(jpe?g|png)$/i.test(file.name)) {
      toast("Choose a JPEG or PNG photo.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast("That photo is over 5 MB. Choose a smaller one.");
      return;
    }
    setProgress(0);
    set.mutate(
      { file, onProgress: setProgress },
      {
        onSuccess: () => toast("Profile photo saved"),
        onError: (e) => toast(e.message),
        onSettled: () => setProgress(null),
      },
    );
  };

  // a real file input inside each label: the click opens the picker itself
  // the photo is a mouse shortcut for the button, so it stays out of the tab order
  const input = (shortcut?: boolean) => (
    <input
      type="file"
      tabIndex={shortcut ? -1 : undefined}
      accept={ACCEPT}
      className="sr-only"
      disabled={busy}
      onChange={(e) => {
        pick(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );
  const percent = progress === null ? null : Math.round(progress * 100);

  return (
    <div className={styles.photoRow}>
      <label className={styles.photoPick} data-busy={busy || undefined} aria-hidden="true">
        {input(true)}
        <Avatar
          name={profile.name}
          username={profile.username}
          size={72}
          photo={profile.avatar_url}
        />
        {percent !== null ? (
          <span className={styles.photoProgress} aria-hidden="true">
            {percent}%
          </span>
        ) : null}
        <span className={styles.photoBadge} aria-hidden="true">
          <CameraIcon size={14} />
        </span>
      </label>
      <div className={styles.photoText}>
        <span className={styles.photoLabel}>Profile photo</span>
        <span className={styles.photoHint} aria-live="polite">
          {percent !== null
            ? `Uploading… ${percent}%`
            : remove.isPending
              ? "Removing…"
              : "Shown next to your name, on trips and comments."}
        </span>
        <div className={styles.photoActions}>
          <label className={styles.photoButton} data-busy={busy || undefined}>
            {input()}
            {has ? "Change photo" : "Upload photo"}
          </label>
          {has ? (
            <button
              type="button"
              className={styles.photoRemove}
              disabled={busy}
              onClick={() =>
                remove.mutate(undefined, {
                  onSuccess: () => toast("Profile photo removed"),
                  onError: (e) => toast(e.message),
                })
              }
            >
              Remove
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
