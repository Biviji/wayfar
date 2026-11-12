import type { Metadata } from "next";
import { Suspense } from "react";
import { TripOrganizePage } from "@/widgets/trip-flow";

export const metadata: Metadata = { title: "Organize your trip" };

/** Board Organize: flights, stays, tickets, places and entry requirements (step 2). */
export default function Page({ params }: PageProps<"/trips/[tripId]/organize">) {
  return (
    <Suspense>
      <Organize params={params} />
    </Suspense>
  );
}

async function Organize({ params }: Pick<PageProps<"/trips/[tripId]/organize">, "params">) {
  const { tripId } = await params;
  return <TripOrganizePage tripId={tripId} />;
}
