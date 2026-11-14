import type { Metadata } from "next";
import { Suspense } from "react";
import { DocumentsView } from "@/features/documents";

export const metadata: Metadata = { title: "Trip documents" };

/** wayfar trip-pages TripDocuments: the Documents tab. */
export default function Page({ params }: PageProps<"/trips/[tripId]/documents">) {
  return (
    <Suspense>
      <Documents params={params} />
    </Suspense>
  );
}

async function Documents({ params }: Pick<PageProps<"/trips/[tripId]/documents">, "params">) {
  const { tripId } = await params;
  return <DocumentsView tripId={tripId} />;
}
