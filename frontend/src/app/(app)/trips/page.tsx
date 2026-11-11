import type { Metadata } from "next";
import { Suspense } from "react";
import { MyTripsView } from "@/features/trips";

export const metadata: Metadata = { title: "My trips" };

/** Boards Trips / TripsEmpty. */
export default function Page() {
  return (
    <Suspense>
      <MyTripsView />
    </Suspense>
  );
}
