import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, type Schemas } from "@/shared/api/client";

export type FoundPlace = Schemas["PlaceOut"];
export type CountryArea = Schemas["AreaOut"];

const DAY = 24 * 60 * 60 * 1000;

/** Places matching the text, in the trip's country (the backend asks the map provider). */
export function usePlaceSearch(q: string, country?: string) {
  const text = q.trim().replace(/\s+/g, " ");
  return useQuery({
    queryKey: ["places", "search", text.toLowerCase(), country ?? ""],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ q: text });
      if (country) params.set("country", country);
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
