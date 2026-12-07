"use client";

import type { ReactNode } from "react";
import {
  NextUp,
  OrganizeView,
  PlanView,
  useTravelSummary,
  type PlanTrip,
} from "@/features/itinerary";
import { DocumentsView, useDocuments } from "@/features/documents";
import { useTravelProfile } from "@/features/profile";
import {
  EntryRequirementsPanel,
  formatTripDates,
  TripView,
  useTrip,
  useUpdateTrip,
  type Trip,
} from "@/features/trips";
import { addDays, daysInclusive, todayIso } from "@/shared/lib/dates";
import { ApiError } from "@/shared/api/client";
import { AlertIcon, Bone, MapIcon, SkeletonGroup, StatusScreen } from "@/shared/ui/states";

/*
 * The trip flow, Create → Organize → Plan → Travel: the trips feature (the trip itself, its
 * visa rule) and the itinerary feature (bookings, day plan) composed per step.
 */

const summary = (t: Trip): PlanTrip => ({
  id: t.id,
  title: t.title,
  destination: t.destination,
  destinationName: t.destination_name,
  startDate: t.start_date,
  endDate: t.end_date,
  dates: t.start_date && t.end_date ? formatTripDates(t.start_date, t.end_date) : "No dates yet",
});

/**
 * Loads one of your trips, with the loading, missing and error states of these steps.
 * `editing`: a step for changing the trip, closed to companions who can only view.
 */
function WithTrip({
  tripId,
  editing = false,
  children,
}: {
  tripId: string;
  editing?: boolean;
  children: (trip: Trip) => ReactNode;
}) {
  const trip = useTrip(tripId);
  if (trip.isPending) {
    return (
      <SkeletonGroup
        label="Loading your trip…"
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
  if (editing && trip.data.state === "past") {
    return (
      <StatusScreen
        framed
        icon={<MapIcon />}
        title="This trip is over"
        actions={[
          ...(trip.data.role === "owner"
            ? [{ label: "Open the journal", href: `/trips/${tripId}/journal`, primary: true }]
            : []),
          { label: "See the schedule", href: `/trips/${tripId}` },
        ]}
      >
        Its plan and bookings stay as they were, and its documents were deleted the day after it
        ended. Write about it in the journal.
      </StatusScreen>
    );
  }
  if (editing && trip.data.role === "viewer") {
    return (
      <StatusScreen
        framed
        icon={<MapIcon />}
        title="You can view this trip"
        actions={[{ label: "See the schedule", href: `/trips/${tripId}`, primary: true }]}
      >
        {trip.data.owner_name ?? "The owner"} shared it with you to view. Ask them for edit access
        to change plans and bookings.
      </StatusScreen>
    );
  }
  return <>{children(trip.data)}</>;
}

/** Step 2, board Organize. */
export function TripOrganizePage({ tripId }: { tripId: string }) {
  return (
    <WithTrip tripId={tripId} editing>
      {(t) => (
        <OrganizeView
          trip={summary(t)}
          entry={<EntryRequirementsPanel trip={t} documents />}
          // a trip's uploaded documents are its owner's own
          documents={
            t.role === "owner" ? (
              <DocumentsView tripId={t.id} section endDate={t.end_date} />
            ) : undefined
          }
        />
      )}
    </WithTrip>
  );
}

/** Step 3, board Plan. */
export function TripPlanPage({ tripId }: { tripId: string }) {
  return (
    <WithTrip tripId={tripId} editing>
      {(t) => <Plan trip={t} />}
    </WithTrip>
  );
}

function Plan({ trip }: { trip: Trip }) {
  const update = useUpdateTrip(trip.id);
  const { start_date: start, end_date: end } = trip;
  // "Add day": one more day at the end of the trip (both dates are sent, as the API asks)
  const addDay =
    start && end
      ? () => update.mutateAsync({ start_date: start, end_date: addDays(end, 1) })
      : undefined;
  // a new trip's last step: "Save trip" takes it out of Drafts
  const save = trip.planning_done ? undefined : () => update.mutateAsync({ planning_done: true });
  return <PlanView trip={summary(trip)} onAddDay={addDay} onSave={save} />;
}

/** "in 3 days" before the trip, nothing once it has started. */
function startsIn(start: string) {
  const today = todayIso();
  if (start <= today) return undefined;
  const days = daysInclusive(today, start) - 1;
  return days === 1 ? "tomorrow" : `in ${days} days`;
}

const nextUp = (t: Trip) =>
  t.start_date && t.end_date ? (
    <NextUp tripId={t.id} start={t.start_date} end={t.end_date} hint={startsIn(t.start_date)} />
  ) : null;

/**
 * Step 4, board Travel: everything for the journey (its own error states), with "Next up", the
 * bookings and plan (itinerary) and the passport's expiry (profile).
 */
export function TripTravelPage({ tripId }: { tripId: string }) {
  const travel = useTravelSummary(tripId);
  const profile = useTravelProfile();
  const passportExpiry = profile.isPending ? undefined : (profile.data?.passport_expiry ?? null);
  // the same files as the trip page's Documents tab
  const files = useDocuments(tripId);
  const trip = useTrip(tripId);
  return (
    <TripView
      id={tripId}
      nextUp={nextUp}
      travel={travel}
      passportExpiry={passportExpiry}
      documents={<DocumentsView tripId={tripId} section endDate={trip.data?.end_date} />}
      files={files.data}
    />
  );
}
