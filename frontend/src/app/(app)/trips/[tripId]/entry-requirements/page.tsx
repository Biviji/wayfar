import type { Metadata } from "next";
import { Suspense } from "react";
import { TripEntryPage } from "@/widgets/trip-page";

export const metadata: Metadata = { title: "Entry requirements" };

/** The trip's visa rule in full, with its source and the honesty lines. */
export default function Page({ params }: PageProps<"/trips/[tripId]/entry-requirements">) {
  return (
    <Suspense>
      <Entry params={params} />
    </Suspense>
  );
}

async function Entry({ params }: Pick<PageProps<"/trips/[tripId]/entry-requirements">, "params">) {
  const { tripId } = await params;
  return <TripEntryPage tripId={tripId} />;
}
