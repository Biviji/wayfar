import type { Metadata } from "next";
import { TripDocumentsScreen, SAMPLE_PARAMS } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Documents" };

/** Sample data until the API exists. */
export function generateStaticParams() {
  return [{ tripId: SAMPLE_PARAMS.tripId }];
}

export default function Page() {
  return <TripDocumentsScreen />;
}
