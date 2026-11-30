import type { Metadata } from "next";
import { Suspense } from "react";
import { TripCreatePage } from "@/widgets/trip-flow";

export const metadata: Metadata = { title: "Create a trip" };

/** Board Main (create trip). */
export default function Page() {
  return (
    <Suspense>
      <TripCreatePage />
    </Suspense>
  );
}
