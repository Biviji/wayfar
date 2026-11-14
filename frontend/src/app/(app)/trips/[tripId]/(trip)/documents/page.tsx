import type { Metadata } from "next";
import { StatusScreen } from "@/shared/ui/states";

export const metadata: Metadata = { title: "Trip documents" };

/** wayfar trip-pages TripDocuments: built in the next step (uploads need the API first). */
export default function Page() {
  return (
    <StatusScreen framed headingLevel={2} icon={null} title="Documents are coming next">
      Passports, tickets and bookings for this trip will live here, available offline.
    </StatusScreen>
  );
}
