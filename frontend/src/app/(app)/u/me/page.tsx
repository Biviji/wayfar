import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileView } from "@/features/profile";

export const metadata: Metadata = { title: "My profile" };

/** Board PublicProfile: how other travellers see you. */
export default function Page() {
  return (
    <Suspense>
      <ProfileView profileRef="me" />
    </Suspense>
  );
}
