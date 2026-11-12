import { BedIcon, PinIcon, PlaneIcon, TicketIcon } from "@/shared/ui/icons";
import type { BookingKind } from "../api/bookings";
import styles from "./itinerary.module.css";

const ICONS = {
  flight: PlaneIcon,
  stay: BedIcon,
  ticket: TicketIcon,
  place: PinIcon,
} satisfies Record<BookingKind, unknown>;

/** A booking kind's icon on its tinted square (board Organize), or just the icon (`bare`). */
export function BookingIcon({
  kind,
  size = 16,
  bare,
}: {
  kind: BookingKind;
  size?: number;
  bare?: boolean;
}) {
  const Icon = ICONS[kind];
  if (bare) return <Icon size={size} aria-hidden="true" />;
  return (
    <span className={styles.kindIcon} data-kind={kind} aria-hidden="true">
      <Icon size={size} />
    </span>
  );
}
