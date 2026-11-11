import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfilePage } from "@/widgets/profile-page";

export const metadata: Metadata = { title: "My profile" };

/** Board PublicProfile: how other travellers see you. */
export default function Page() {
  return (
    <Suspense>
      <ProfilePage profileRef="me" />
    </Suspense>
  );
}
