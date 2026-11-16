"use client";

import { useState } from "react";
import { toast } from "@/shared/lib/toast";
import { Avatar } from "@/shared/ui/Avatar";
import { useRemoveAvatar, useSetAvatar, type Profile } from "../api/people";
import styles from "./people.module.css";

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,.jpg,.jpeg,.png";

/**
 * Your profile photo: pick one (it uploads straight away and is cropped square) or remove it.
 * The server checks the file again and strips everything but the picture.
 */
export function AvatarPicker({ profile }: { profile: Profile }) {
  const set = useSetAvatar();
  const remove = useRemoveAvatar();
  const [progress, setProgress] = useState<number | null>(null);
  const busy = set.isPending || remove.isPending;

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

  return (
    <div className={styles.photoRow}>
      <Avatar
        name={profile.name}
        username={profile.username}
        size={64}
        photo={profile.avatar_url}
      />
      <div className={styles.photoText}>
        <span className={styles.photoLabel}>Profile photo</span>
        <span className={styles.photoHint}>
          {progress !== null
            ? `Uploading… ${Math.round(progress * 100)}%`
            : "Shown next to your name, on trips and comments."}
        </span>
        <div className={styles.photoActions}>
          {/* a real file input under the button: the click opens the picker itself */}
          <label className={styles.photoButton} data-busy={busy || undefined}>
            <input
              type="file"
              accept={ACCEPT}
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {profile.avatar_url ? "Change photo" : "Upload photo"}
          </label>
          {profile.avatar_url ? (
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
