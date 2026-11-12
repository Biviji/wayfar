import { BagIcon, BedIcon, BowlIcon, PinIcon, SparkleIcon, TrainIcon } from "@/shared/ui/icons";
import type { Category } from "../api/itinerary";
import styles from "./itinerary.module.css";

const ICONS = {
  sightseeing: PinIcon,
  food: BowlIcon,
  transport: TrainIcon,
  shopping: BagIcon,
  stay: BedIcon,
  other: SparkleIcon,
} satisfies Record<Category, unknown>;

/** The category's icon on its tinted square (board Plan), or just the icon (`bare`). */
export function CategoryIcon({
  category,
  size = 16,
  bare,
}: {
  category: Category;
  size?: number;
  bare?: boolean;
}) {
  const Icon = ICONS[category] ?? SparkleIcon;
  if (bare) return <Icon size={size} aria-hidden="true" />;
  return (
    <span className={styles.catIcon} data-category={category} aria-hidden="true">
      <Icon size={size} />
    </span>
  );
}
