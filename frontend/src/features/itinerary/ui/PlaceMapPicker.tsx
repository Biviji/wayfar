"use client";

import { Dialog } from "@/shared/ui/Dialog";
import { MapView, type MapArea, type MapPin, type MapSpot } from "@/shared/ui/MapView";
import styles from "./itinerary.module.css";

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
}: {
  open: boolean;
  onClose: () => void;
  onPick: (spot: MapSpot) => void;
  pins: MapPin[];
  area?: MapArea | null;
  dayLabel: string;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Choose the place on the map"
      subtitle={`Click a place, or anywhere to drop a pin · ${dayLabel}`}
      width={1000}
    >
      {open ? (
        <div className={styles.pickMap}>
          <MapView
            pins={pins}
            area={area}
            label={`Map to choose a place for ${dayLabel}`}
            onPick={(spot) => {
              onClose();
              onPick(spot);
            }}
            pickLabel="Use this place"
            filters
          />
        </div>
      ) : null}
    </Dialog>
  );
}
