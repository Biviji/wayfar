import type { Metadata } from "next";
import { Suspense } from "react";
import { PeopleView } from "@/features/profile";

export const metadata: Metadata = { title: "Followers" };

/** Board Followers for your own profile (`?tab=following` for the people you follow). */
export default function Page() {
  return (
    <Suspense>
      <PeopleView profileRef="me" />
    </Suspense>
  );
}
