import type { Metadata } from "next";
import { Suspense } from "react";
import { TripView } from "@/features/trips";

export const metadata: Metadata = { title: "Trip" };

/** A trip on another traveller's profile (only if you may see it). */
export default function Page({ params }: PageProps<"/u/[username]/trips/[tripId]">) {
  return (
    <Suspense>
      <Trip params={params} />
    </Suspense>
  );
}

async function Trip({ params }: Pick<PageProps<"/u/[username]/trips/[tripId]">, "params">) {
  const { username, tripId } = await params;
  return <TripView id={tripId} username={decodeURIComponent(username)} />;
}
