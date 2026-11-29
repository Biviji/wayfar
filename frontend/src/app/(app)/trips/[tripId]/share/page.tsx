import { redirect } from "next/navigation";

/** The trip's share dialog opens over the trip page (it closes with Back). */
export default async function Page({ params }: PageProps<"/trips/[tripId]/share">) {
  const { tripId } = await params;
  redirect(`/trips/${encodeURIComponent(tripId)}?dialog=share`);
}
