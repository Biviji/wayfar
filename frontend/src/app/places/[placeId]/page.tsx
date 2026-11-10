import type { Metadata } from "next";
import { PlaceDetailsScreen, SAMPLE_PARAMS } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Place details" };

/** Sample data until the API exists. */
export function generateStaticParams() {
  return [{ placeId: SAMPLE_PARAMS.placeId }];
}

export default function Page() {
  return <PlaceDetailsScreen />;
}
