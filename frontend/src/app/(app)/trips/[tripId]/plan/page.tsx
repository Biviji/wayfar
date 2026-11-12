import type { Metadata } from "next";
import { Suspense } from "react";
import { TripPlanPage } from "@/widgets/trip-flow";

export const metadata: Metadata = { title: "Plan your days" };

/** Board Plan: build the trip's itinerary day by day. */
export default function Page({ params }: PageProps<"/trips/[tripId]/plan">) {
  return (
    <Suspense>
      <Plan params={params} />
    </Suspense>
  );
}

async function Plan({ params }: Pick<PageProps<"/trips/[tripId]/plan">, "params">) {
  const { tripId } = await params;
  return <TripPlanPage tripId={tripId} />;
}
