"use client";

import { Dialog } from "@/shared/ui/Dialog";
import type { MapArea, MapCard, MapPin, MapSpot } from "@/shared/ui/MapView";
import styles from "./itinerary.module.css";
import { SearchableMap } from "./SearchableMap";

/**
 * "Choose on the map", from the Place field: the day's other stops for context, every place
 * the map knows (sights, shops, stations…) and any spot as a dropped pin.
 */
export function PlaceMapPicker({
  open,
  onClose,
  onPick,
  pins,
  area,
  dayLabel,
  country,
  chosen,
  onRemove,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (spot: MapSpot) => void;
  pins: MapPin[];
  area?: MapArea | null;
  dayLabel: string;
  /** The trip's country: the search looks there. */
  country?: string;
  /** The place already chosen for this activity, if any. */
  chosen?: { lat: number; lng: number; name: string } | null;
  /** Clear the chosen place (the picker stays open to choose another). */
  onRemove?: () => void;
}) {
  // the chosen place: its pin, or the same spot on the map (within ~40 m), or its name
  const isChosen = (spot: MapSpot & { pinId?: string }) =>
    !!chosen &&
    (spot.pinId === "this" ||
      (!spot.dropped &&
        (spot.name === chosen.name ||
          Math.hypot(
            (spot.lat - chosen.lat) * 111_000,
            (spot.lng - chosen.lng) * 111_000 * Math.cos((chosen.lat * Math.PI) / 180),
          ) < 40)));
  const card = (spot: MapSpot & { pinId?: string }): MapCard | null => {
    if (isChosen(spot) && onRemove) {
      return {
        note: "Chosen for this activity",
        actions: [
          { label: "Remove", tone: "danger", run: onRemove },
          { label: "Keep", tone: "secondary", run: () => {} },
        ],
      };
    }
    // another activity's pin: just its name, it can't be this one's place
    if (spot.pinId) return { note: "Already in your plan", actions: [] };
    return null;
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Choose the place on the map"
      subtitle={
        chosen
          ? `Chosen: ${chosen.name}. Click another place to change it, or the pin to remove it.`
          : `Search, click a place, or click anywhere to drop a pin · ${dayLabel}`
      }
      width={1000}
    >
      {open ? (
        <div className={styles.pickMap}>
          <SearchableMap
            country={country}
            pins={pins}
            area={area}
            label={`Map to choose a place for ${dayLabel}`}
            onPick={(spot) => {
              onClose();
              onPick(spot);
            }}
            pickLabel={chosen ? "Use this place instead" : "Use this place"}
            card={card}
            filters
          />
        </div>
      ) : null}
    </Dialog>
  );
}
