"use client";

import { toast } from "@/shared/lib/toast";
import { HeartToggle } from "@/shared/ui/HeartToggle";
import { useSavedDestinations, useToggleSaved } from "../api/saved";
import styles from "./saved.module.css";

/** "Save" / "Saved" for a destination. Only for signed-in travellers. */
export function SaveDestinationButton({ code, name }: { code: string; name: string }) {
  const saved = useSavedDestinations();
  const toggle = useToggleSaved();
  const isSaved = !!saved.data?.some((d) => d.code === code);
  return (
    <HeartToggle
      size={40}
      className={styles.saveButton}
      pressed={isSaved}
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
      {isSaved ? "Saved" : "Save destination"}
    </HeartToggle>
  );
}
