import type { Metadata } from "next";
import { StatusScreen } from "@/shared/ui/states";

export const metadata: Metadata = { title: "Trip journal" };

/** wayfar trip-pages TripJournal: built after Documents. */
export default function Page() {
  return (
    <StatusScreen framed headingLevel={2} icon={null} title="The journal is coming soon">
      Photos and notes for each day of the trip will live here, and become your trip&apos;s public
      recap when you publish it.
    </StatusScreen>
  );
}
