import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicTripPage } from "@/widgets/public-trip";

export const metadata: Metadata = { title: "Trip" };

/** Someone's trip from their profile: the recap (only if you may see the trip). */
export default function Page({ params }: PageProps<"/u/[username]/trips/[tripId]">) {
  return (
    <Suspense>
      <Trip params={params} />
    </Suspense>
  );
}

async function Trip({ params }: Pick<PageProps<"/u/[username]/trips/[tripId]">, "params">) {
  const { username, tripId } = await params;
  return <PublicTripPage username={decodeURIComponent(username)} tripId={tripId} />;
}
