"use client";

import { PlanView } from "@/features/itinerary";
import { formatTripDates, useTrip } from "@/features/trips";
import { ApiError } from "@/shared/api/client";
import { AlertIcon, Bone, MapIcon, SkeletonGroup, StatusScreen } from "@/shared/ui/states";

/** Board Plan for one of your trips: the trips and itinerary features composed together. */
export function TripPlanPage({ tripId }: { tripId: string }) {
  const trip = useTrip(tripId);

  if (trip.isPending) {
    return (
      <SkeletonGroup
        label="Loading your plan…"
        style={{ display: "flex", flexDirection: "column", gap: 16 }}
      >
        <Bone width={90} height={10} />
        <Bone width={300} height={26} />
        <Bone width="100%" height={56} />
        <Bone width="100%" height={260} />
      </SkeletonGroup>
    );
  }
  if (trip.isError) {
    const missing = trip.error instanceof ApiError && trip.error.status === 404;
    return (
      <StatusScreen
        framed
        tone={missing ? "accent" : "danger"}
        icon={missing ? <MapIcon /> : <AlertIcon />}
        eyebrow={missing ? "Error 404" : undefined}
        title={missing ? "We couldn't find this trip" : "We couldn't load this trip"}
        actions={[
          { label: "Go to my trips", href: "/trips", primary: true },
          ...(missing ? [] : [{ label: "Try again", onClick: () => void trip.refetch() }]),
        ]}
      >
        {missing ? "It may have been deleted, or the link is wrong." : trip.error.message}
      </StatusScreen>
    );
  }

  const t = trip.data;
  return (
    <PlanView
      trip={{
        id: t.id,
        title: t.title,
        destination: t.destination,
        destinationName: t.destination_name,
        startDate: t.start_date,
        endDate: t.end_date,
        dates:
          t.start_date && t.end_date ? formatTripDates(t.start_date, t.end_date) : "No dates yet",
      }}
    />
  );
}
