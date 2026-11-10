import type { Metadata } from "next";
import { TravelScreen, SAMPLE_PARAMS } from "@/widgets/prototype";

export const metadata: Metadata = { title: "4 · Travel" };

/** Sample data until the API exists. */
export function generateStaticParams() {
  return [{ tripId: SAMPLE_PARAMS.tripId }];
}

export default function Page() {
  return <TravelScreen />;
}
