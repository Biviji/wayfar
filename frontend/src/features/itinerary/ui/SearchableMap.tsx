"use client";

import { useState, type ComponentProps } from "react";
import { MapView, type MapApi, type MapSpot } from "@/shared/ui/MapView";
import { useMapPlaces } from "../api/places";
import { MapSearch } from "./MapSearch";

/** A map with a place search over it that looks near what is on screen. */
type Focus = (MapSpot & { key: string; pinId?: string }) | null;

export function SearchableMap({
  country,
  focus: shown,
  onFocus,
  ...map
}: Omit<
  ComponentProps<typeof MapView>,
  "overlay" | "focus" | "onCenter" | "onReady" | "places" | "onView"
> & {
  /** The trip's country (ISO code): results come from there. */
  country?: string;
  /** The place shown (with `onFocus`, the page decides, e.g. a stop clicked in a list). */
  focus?: Focus;
  onFocus?: (focus: Focus) => void;
}) {
  const [center, setCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [own, setOwn] = useState<Focus>(null);
  const focus = onFocus ? (shown ?? null) : own;
  const setFocus = onFocus ?? setOwn;
  const [api, setApi] = useState<MapApi | null>(null);
  const ours = useMapPlaces();
  return (
    <MapView
      {...map}
      places={ours.places}
      onView={ours.onView}
      onCenter={setCenter}
      onReady={setApi}
      focus={focus}
      overlay={
        <MapSearch
          country={country}
          near={center}
          nearby={api?.nearby}
          onChoose={(spot) => setFocus({ ...spot, key: `${spot.lat},${spot.lng},${Date.now()}` })}
        />
      }
    />
  );
}
