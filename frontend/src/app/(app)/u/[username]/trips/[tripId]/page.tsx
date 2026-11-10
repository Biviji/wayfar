import type { Metadata } from "next";
import { PastTripScreen, SAMPLE_PARAMS } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Past trip" };

/** Sample data until the API exists. */
export function generateStaticParams() {
  return [{ username: SAMPLE_PARAMS.username, tripId: SAMPLE_PARAMS.tripId }];
}

export default function Page() {
  return <PastTripScreen />;
}
