import { BedIcon, DocIcon, IdCardIcon, PlaneIcon, TicketIcon } from "@/shared/ui/icons";
import type { DocCategory, TripDocument } from "../api/documents";
import styles from "./documents.module.css";

/** PDF / JPG / PNG in its tint (38×44). */
export function FileBadge({ type }: { type: TripDocument["file_type"] }) {
  return (
    <span className={styles.badge} data-type={type} aria-hidden="true">
      {type.toUpperCase()}
    </span>
  );
}

export function CategoryIcon({ category, size = 16 }: { category: DocCategory; size?: number }) {
  switch (category) {
    case "identity":
      return <IdCardIcon size={size} />;
    case "flights":
      return <PlaneIcon size={size} />;
    case "stays":
      return <BedIcon size={size} />;
    case "tickets":
      return <TicketIcon size={size} />;
    default:
      return <DocIcon size={size} />;
  }
}
