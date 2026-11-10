import type { Metadata } from "next";
import { EntryRequirementsScreen, SAMPLE_PARAMS } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Entry requirements" };

/** Sample data until the API exists. */
export function generateStaticParams() {
  return [{ tripId: SAMPLE_PARAMS.tripId }];
}

export default function Page() {
  return <EntryRequirementsScreen />;
}
