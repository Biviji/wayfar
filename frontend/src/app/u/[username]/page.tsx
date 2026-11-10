import type { Metadata } from "next";
import { TravellerScreen, SAMPLE_PARAMS } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Another traveller" };

/** Sample data until the API exists. */
export function generateStaticParams() {
  return [{ username: SAMPLE_PARAMS.username }];
}

export default function Page() {
  return <TravellerScreen />;
}
