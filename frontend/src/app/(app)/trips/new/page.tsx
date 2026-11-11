import type { Metadata } from "next";
import { Suspense } from "react";
import { NewTripView } from "@/features/trips";

export const metadata: Metadata = { title: "Create a trip" };

/** Board Main (create trip). */
export default function Page() {
  return (
    <Suspense>
      <NewTripView />
    </Suspense>
  );
}
