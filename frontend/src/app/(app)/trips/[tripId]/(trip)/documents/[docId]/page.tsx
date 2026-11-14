import { redirect } from "next/navigation";

/** Not built yet: the trip overview has everything that's real so far. */
export default async function Page({ params }: PageProps<"/trips/[tripId]/documents/[docId]">) {
  const { tripId } = await params;
  redirect(`/trips/${encodeURIComponent(tripId)}`);
}
