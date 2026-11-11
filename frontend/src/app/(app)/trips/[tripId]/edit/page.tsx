import type { Metadata } from "next";
import { Suspense } from "react";
import { EditTripView } from "@/features/trips";

export const metadata: Metadata = { title: "Edit trip" };

export default function Page({ params }: PageProps<"/trips/[tripId]/edit">) {
  return (
    <Suspense>
      <Edit params={params} />
    </Suspense>
  );
}

async function Edit({ params }: Pick<PageProps<"/trips/[tripId]/edit">, "params">) {
  const { tripId } = await params;
  return <EditTripView id={tripId} />;
}
