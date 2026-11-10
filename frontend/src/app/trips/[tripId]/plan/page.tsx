import type { Metadata } from "next";
import { ItineraryScreen, SAMPLE_PARAMS } from "@/widgets/prototype";

export const metadata: Metadata = { title: "3 · Build itinerary" };

/** Sample data until the API exists. */
export function generateStaticParams() {
  return [{ tripId: SAMPLE_PARAMS.tripId }];
}

export default function Page() {
  return <ItineraryScreen />;
}
