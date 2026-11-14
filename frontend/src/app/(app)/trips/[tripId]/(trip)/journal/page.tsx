import type { Metadata } from "next";
import { Suspense } from "react";
import { TripJournalTab } from "@/widgets/trip-page";

export const metadata: Metadata = { title: "Trip journal" };

/** wayfar trip-pages TripJournal: the Journal tab. */
export default function Page({ params }: PageProps<"/trips/[tripId]/journal">) {
  return (
    <Suspense>
      <Journal params={params} />
    </Suspense>
  );
}

async function Journal({ params }: Pick<PageProps<"/trips/[tripId]/journal">, "params">) {
  const { tripId } = await params;
  return <TripJournalTab tripId={tripId} />;
}
