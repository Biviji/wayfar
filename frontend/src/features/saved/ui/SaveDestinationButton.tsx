"use client";

import { toast } from "@/shared/lib/toast";
import { HeartIcon } from "@/shared/ui/icons";
import { useSavedDestinations, useToggleSaved } from "../api/saved";
import styles from "./saved.module.css";

/** "Save" / "Saved" for a destination. Only for signed-in travellers. */
export function SaveDestinationButton({ code, name }: { code: string; name: string }) {
  const saved = useSavedDestinations();
  const toggle = useToggleSaved();
  const isSaved = !!saved.data?.some((d) => d.code === code);
  return (
    <button
      type="button"
      className={styles.saveButton}
      aria-pressed={isSaved}
      disabled={saved.isPending || toggle.isPending}
      onClick={() =>
        toggle.mutate(
          { code, save: !isSaved },
          {
            onSuccess: () => toast(isSaved ? `${name} removed from saved` : `${name} saved`),
            onError: (e) => toast(e.message),
          },
        )
      }
    >
      <HeartIcon size={15} fill={isSaved ? "currentColor" : "none"} />
      {isSaved ? "Saved" : "Save destination"}
    </button>
  );
}
