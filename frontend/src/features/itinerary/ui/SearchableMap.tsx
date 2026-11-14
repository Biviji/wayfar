"use client";

import { useState, type ComponentProps } from "react";
import { MapView, type MapApi, type MapSpot } from "@/shared/ui/MapView";
import { MapSearch } from "./MapSearch";

/** A map with a place search over it that looks near what is on screen. */
export function SearchableMap({
  country,
  ...map
}: Omit<ComponentProps<typeof MapView>, "overlay" | "focus" | "onCenter" | "onReady"> & {
  /** The trip's country (ISO code): results come from there. */
  country?: string;
}) {
  const [center, setCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [focus, setFocus] = useState<(MapSpot & { key: string }) | null>(null);
  const [api, setApi] = useState<MapApi | null>(null);
  return (
    <MapView
      {...map}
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
