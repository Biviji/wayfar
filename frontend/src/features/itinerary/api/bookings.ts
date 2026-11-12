import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type Schemas } from "@/shared/api/client";
import { itineraryKeys } from "./itinerary";

export type Booking = Schemas["BookingOut"];
export type BookingKind = Booking["kind"];
export type FlightInput = Schemas["FlightIn"];
export type StayInput = Schemas["StayIn"];
export type TicketInput = Schemas["TicketIn"];
export type PlaceInput = Schemas["PlaceIn"];
export type TicketType = NonNullable<TicketInput["subtype"]>;

/** The URL segment for each kind's create/update endpoints. */
const SEGMENT: Record<BookingKind, string> = {
  flight: "flights",
  stay: "stays",
  ticket: "tickets",
  place: "places",
};

export const bookingKeys = {
  trip: (tripId: string) => ["bookings", tripId] as const,
};

const base = (tripId: string) => `/trips/${encodeURIComponent(tripId)}/bookings`;

/** Flights, stays, tickets and places for a trip: by date and time, places last. */
export const useBookings = (tripId: string) =>
  useQuery({
    queryKey: bookingKeys.trip(tripId),
    queryFn: () => api<Booking[]>(base(tripId)),
  });

type SaveArgs =
  | { kind: "flight"; id?: string; body: FlightInput }
  | { kind: "stay"; id?: string; body: StayInput }
  | { kind: "ticket"; id?: string; body: TicketInput }
  | { kind: "place"; id?: string; body: PlaceInput };

/** Adds a booking, or replaces it when `id` is given. */
export function useSaveBooking(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, id, body }: SaveArgs) => {
      const url = `${base(tripId)}/${SEGMENT[kind]}`;
      return id
        ? api<Booking>(`${url}/${encodeURIComponent(id)}`, { method: "PUT", body })
        : api<Booking>(url, { method: "POST", body });
    },
    onSuccess: (_, args) => {
      void qc.invalidateQueries({ queryKey: bookingKeys.trip(tripId) });
      // "Also add to itinerary" puts the ticket on the plan too
      if (args.kind === "ticket" && args.body.add_to_plan)
        void qc.invalidateQueries({ queryKey: itineraryKeys.trip(tripId) });
    },
  });
}

export function useDeleteBooking(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<void>(`${base(tripId)}/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: bookingKeys.trip(tripId) }),
  });
}
