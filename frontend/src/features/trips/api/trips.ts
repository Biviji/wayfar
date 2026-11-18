import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, upload, type Schemas } from "@/shared/api/client";

export type Trip = Schemas["TripOut"];
export type TripInput = Schemas["TripIn"];
export type TripUpdate = Schemas["TripUpdateIn"];
export type Visibility = Trip["visibility"];

export const tripKeys = {
  all: ["trips"] as const,
  list: ["trips", "list"] as const,
  one: (id: string) => ["trips", "one", id] as const,
  profile: (username: string) => ["trips", "profile", username] as const,
};

/** Your trips; shared by the list page and anything that only needs a count. */
export const tripsQuery = () =>
  queryOptions({ queryKey: tripKeys.list, queryFn: () => api<Trip[]>("/trips") });

export const useTrips = () => useQuery(tripsQuery());

/** Your own trip, or (with `username`) a trip from that traveller's profile. */
export const useTrip = (id: string, username?: string) =>
  useQuery({
    queryKey: username ? [...tripKeys.profile(username), id] : tripKeys.one(id),
    queryFn: () =>
      api<Trip>(
        username
          ? `/people/${encodeURIComponent(username)}/trips/${encodeURIComponent(id)}`
          : `/trips/${encodeURIComponent(id)}`,
      ),
  });

/** Trips on someone's profile that you may see, plus how many are for followers only. */
export const useProfileTrips = (username: string) =>
  useQuery({
    queryKey: tripKeys.profile(username),
    queryFn: () => api<Schemas["ProfileTripsOut"]>(`/people/${encodeURIComponent(username)}/trips`),
  });

/** Trips that people you follow share with followers or everyone, newest first. */
export const useFeed = () =>
  useQuery({
    queryKey: ["trips", "feed"],
    queryFn: () => api<Schemas["FeedItemOut"][]>("/people/me/feed"),
  });

function useTripsChanged() {
  const qc = useQueryClient();
  return (trip?: Trip) => {
    if (trip) qc.setQueryData(tripKeys.one(trip.id), trip);
    void qc.invalidateQueries({ queryKey: tripKeys.list });
    void qc.invalidateQueries({ queryKey: ["trips", "profile"] });
    void qc.invalidateQueries({ queryKey: ["people"] }); // trip and country counts
  };
}

/** Your own cover photo for a trip (it uploads straight away and replaces the old one). */
export function useSetTripCover(id: string) {
  const changed = useTripsChanged();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ file, onProgress }: { file: File; onProgress?: (p: number) => void }) => {
      const form = new FormData();
      form.append("file", file);
      return upload<Trip>(
        `/trips/${encodeURIComponent(id)}/cover`,
        form,
        onProgress,
        undefined,
        "PUT",
      );
    },
    onSuccess: (trip) => {
      changed(trip);
      void qc.invalidateQueries({ queryKey: ["public-trip"] });
    },
  });
}

/** Back to the destination's default cover photo. */
export function useRemoveTripCover(id: string) {
  const changed = useTripsChanged();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<Trip>(`/trips/${encodeURIComponent(id)}/cover`, { method: "DELETE" }),
    onSuccess: (trip) => {
      changed(trip);
      void qc.invalidateQueries({ queryKey: ["public-trip"] });
    },
  });
}

export function useCreateTrip() {
  const changed = useTripsChanged();
  return useMutation({
    mutationFn: (body: TripInput) => api<Trip>("/trips", { body }),
    onSuccess: changed,
  });
}

export function useUpdateTrip(id: string) {
  const changed = useTripsChanged();
  return useMutation({
    mutationFn: (body: TripUpdate) =>
      api<Trip>(`/trips/${encodeURIComponent(id)}`, { method: "PATCH", body }),
    onSuccess: changed,
  });
}

export function useDeleteTrip() {
  const qc = useQueryClient();
  const changed = useTripsChanged();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/trips/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: (_, id) => {
      qc.removeQueries({ queryKey: tripKeys.one(id) });
      changed();
    },
  });
}
