import type { Metadata } from "next";
import { Suspense } from "react";
import { TripTravelPage } from "@/widgets/trip-flow";

export const metadata: Metadata = { title: "Trip" };

/** Board Travel: the trip overview. */
export default function Page({ params }: PageProps<"/trips/[tripId]">) {
  return (
    <Suspense>
      <Trip params={params} />
    </Suspense>
  );
}

async function Trip({ params }: Pick<PageProps<"/trips/[tripId]">, "params">) {
  const { tripId } = await params;
  return <TripTravelPage tripId={tripId} />;
}
