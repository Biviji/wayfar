"use client";

import { useMe } from "@/features/auth";
import { NewTripView } from "@/features/trips";

/** Step 1, Create: the trip form, with you as its first companion. */
export function TripCreatePage() {
  const me = useMe();
  return <NewTripView you={me.data ? { name: me.data.name, email: me.data.email } : undefined} />;
}
