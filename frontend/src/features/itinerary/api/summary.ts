import { useMemo } from "react";
import { travelSummary, type TravelSummary } from "../model/bookings";
import { useBookings } from "./bookings";
import { usePlanItems } from "./itinerary";

/** Flights, stays and planned days of a trip, for the Travel overview (undefined while loading). */
export function useTravelSummary(tripId: string): TravelSummary | undefined {
  const bookings = useBookings(tripId);
  const items = usePlanItems(tripId);
  return useMemo(
    () =>
      bookings.data && items.data
        ? travelSummary(
            bookings.data,
            items.data.map((i) => i.day),
          )
        : undefined,
    [bookings.data, items.data],
  );
}
