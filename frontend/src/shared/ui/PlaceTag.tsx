import type { ReactNode } from "react";
import { CloseIcon, PinIcon } from "./icons";
import styles from "./placeTag.module.css";

/**
 * A place's name with a pin (wayfar trip-pages: journal days, the recap). With `onRemove` it
 * gets an ✕; with `onAdd` it's a dashed "+ Name" suggestion; `tone="blue"` in tag inputs.
 */
export function PlaceTag({
  children,
  onRemove,
  onAdd,
  tone = "grey",
}: {
  children: ReactNode;
  onRemove?: () => void;
  onAdd?: () => void;
  tone?: "grey" | "blue";
}) {
  if (onAdd) {
    return (
      <button type="button" className={styles.tag} data-suggest="" onClick={onAdd}>
        + {children}
      </button>
    );
  }
  return (
    <span className={styles.tag} data-tone={tone}>
      <PinIcon size={13} />
      {children}
      {onRemove ? (
        <button
          type="button"
          className={styles.remove}
          onClick={onRemove}
          aria-label={`Remove ${typeof children === "string" ? children : "place"}`}
        >
          <CloseIcon size={12} />
        </button>
      ) : null}
    </span>
  );
}
