import type { Metadata } from "next";
import { Suspense } from "react";
import { TripTravelPage } from "@/widgets/trip-flow";

export const metadata: Metadata = { title: "Travel" };

/** Board Travel: step 4, everything for the journey. */
export default function Page({ params }: PageProps<"/trips/[tripId]/travel">) {
  return (
    <Suspense>
      <Travel params={params} />
    </Suspense>
  );
}

async function Travel({ params }: Pick<PageProps<"/trips/[tripId]/travel">, "params">) {
  const { tripId } = await params;
  return <TripTravelPage tripId={tripId} />;
}
