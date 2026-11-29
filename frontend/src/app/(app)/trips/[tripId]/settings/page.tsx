import { redirect } from "next/navigation";

/** The trip's settings dialog opens over the trip page (it closes with Back). */
export default async function Page({ params }: PageProps<"/trips/[tripId]/settings">) {
  const { tripId } = await params;
  redirect(`/trips/${encodeURIComponent(tripId)}?dialog=settings`);
}
