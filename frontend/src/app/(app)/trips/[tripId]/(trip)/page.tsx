import type { Metadata } from "next";
import { Suspense } from "react";
import { TripScheduleTab } from "@/widgets/trip-page";

export const metadata: Metadata = { title: "Trip schedule" };

/** wayfar trip-pages TripDetails: the Schedule tab (the trip's default tab). */
export default function Page({ params }: PageProps<"/trips/[tripId]">) {
  return (
    <Suspense>
      <Schedule params={params} />
    </Suspense>
  );
}

async function Schedule({ params }: Pick<PageProps<"/trips/[tripId]">, "params">) {
  const { tripId } = await params;
  return <TripScheduleTab tripId={tripId} />;
}
