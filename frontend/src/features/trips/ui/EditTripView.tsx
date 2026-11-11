"use client";

import { Bone, SkeletonGroup } from "@/shared/ui/states";
import { useTrip } from "../api/trips";
import { TripForm } from "./TripForm";
import { TripView } from "./TripView";

/** /trips/[id]/edit: the create form, filled with the saved trip. */
export function EditTripView({ id }: { id: string }) {
  const trip = useTrip(id);
  if (trip.isPending) {
    return (
      <SkeletonGroup
        label="Loading trip…"
        style={{ display: "flex", flexDirection: "column", gap: 16 }}
      >
        <Bone width={240} height={24} />
        <Bone height={320} shape="box" />
      </SkeletonGroup>
    );
  }
  // missing or not yours: the overview shows the right error screen
  if (trip.isError) return <TripView id={id} />;
  return <TripForm key={trip.data.updated_at} trip={trip.data} />;
}
