import { useMemo, useState } from "react";
import type { MapSpot, MapView } from "@/shared/ui/MapView";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, type Schemas } from "@/shared/api/client";

export type FoundPlace = Schemas["PlaceOut"];
export type CountryArea = Schemas["AreaOut"];

const DAY = 24 * 60 * 60 * 1000;

/** Places matching the text, in the trip's country (the backend asks the map provider). */
export function usePlaceSearch(
  q: string,
  country?: string,
  /** Prefer places near here (e.g. the middle of the map). */
  near?: { lat: number; lng: number } | null,
) {
  const text = q.trim().replace(/\s+/g, " ");
  // ~1 km steps, so a map moved a little reuses the answer
  const at = near ? { lat: +near.lat.toFixed(2), lng: +near.lng.toFixed(2) } : null;
  return useQuery({
    queryKey: ["places", "search", text.toLowerCase(), country ?? "", at?.lat, at?.lng],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ q: text });
      if (country) params.set("country", country);
      if (at) {
        params.set("lat", String(at.lat));
        params.set("lng", String(at.lng));
      }
      return api<FoundPlace[]>(`/places/search?${params}`, { signal });
    },
    enabled: text.length >= 2,
    staleTime: DAY,
    retry: false,
    // keep the last list while the next one loads, so it doesn't flicker
    placeholderData: keepPreviousData,
  });
}

/** What is at a point on the map (a street or a building), or null. */
export const placeAt = (lat: number, lng: number) =>
  api<FoundPlace | null>(
    `/places/reverse?${new URLSearchParams({ lat: String(lat), lng: String(lng) })}`,
  );

/**
 * The place text and pin for a spot clicked on the map. A dropped pin gets the address there
 * ("31 Taito, Taito, Tokyo…"), or its coordinates when nothing is known. `name` is the place's
 * own name (a hotel, a museum), when it has one.
 */
export async function spotPlace(
  spot: {
    name: string;
    lat: number;
    lng: number;
    dropped?: boolean;
  },
  /** For a named place, give its street address instead of its name (the name goes elsewhere). */
  { address = false }: { address?: boolean } = {},
): Promise<{
  place: string;
  pin: { lat: number; lng: number; placeId: string | null };
  /** The place's own name (a hotel, a museum), when the spot is one; null for a bare address. */
  name: string | null;
}> {
  const pin = { lat: spot.lat, lng: spot.lng, placeId: null as string | null };
  if (!spot.dropped && !address)
    return { place: spot.name.slice(0, 200), pin, name: spot.name || null };
  if (!spot.dropped) {
    const found = await placeAt(spot.lat, spot.lng).catch(() => null);
    return {
      place: (found?.address || spot.name).slice(0, 200),
      pin: { ...pin, placeId: found?.id ?? null },
      name: spot.name || null,
    };
  }
  const found = await placeAt(spot.lat, spot.lng).catch(() => null);
  // "31 Taito, Taito, Tokyo…" already names the street; else "Name, address"
  const text = !found
    ? ""
    : found.address.includes(found.name)
      ? found.address
      : [found.name, found.address].filter(Boolean).join(", ");
  return {
    place: text.slice(0, 200) || `${spot.lat.toFixed(5)}, ${spot.lng.toFixed(5)}`,
    pin: { ...pin, placeId: found?.id ?? null },
    // a street address isn't a name
    name: found?.name && !found.address.includes(found.name) ? found.name : null,
  };
}

/** Where the trip's country is, to show it before any place is pinned. */
export const useCountryArea = (country: string, name: string) =>
  useQuery({
    queryKey: ["places", "area", country],
    queryFn: () =>
      api<CountryArea | null>(`/places/area?${new URLSearchParams({ country, name })}`),
    enabled: !!country && name.length >= 2,
    staleTime: Infinity,
    retry: false,
  });

/** From this zoom in, the map shows our own places for what is on screen. */
const PLACES_ZOOM = 13;

/**
 * Our own places (Foursquare's open data) in the part of the map on screen, as map spots, and
 * the `onView` to give the map. Nothing loads while zoomed out.
 */
export function useMapPlaces() {
  const [view, setView] = useState<MapView | null>(null);
  // ~100 m steps, so a map nudged a little asks nothing new
  const box =
    view && view.zoom >= PLACES_ZOOM
      ? [
          Math.floor(view.west * 1000) / 1000,
          Math.floor(view.south * 1000) / 1000,
          Math.ceil(view.east * 1000) / 1000,
          Math.ceil(view.north * 1000) / 1000,
        ]
      : null;
  const query = useQuery({
    queryKey: ["places", "around", box],
    queryFn: ({ signal }) => {
      const [west, south, east, north] = box!;
      const params = new URLSearchParams({
        west: String(west),
        south: String(south),
        east: String(east),
        north: String(north),
      });
      return api<FoundPlace[]>(`/places/around?${params}`, { signal });
    },
    enabled: !!box,
    staleTime: DAY,
    retry: false,
    // the dots stay while the next part of the map loads
    placeholderData: keepPreviousData,
  });
  const data = box ? query.data : undefined;
  const places = useMemo<MapSpot[] | undefined>(
    () =>
      data?.map((p) => ({
        name: p.name,
        lat: p.lat,
        lng: p.lng,
        kind: p.kind ?? "place",
        group: p.group ?? "other",
      })),
    [data],
  );
  return { places, onView: setView };
}
