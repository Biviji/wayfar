import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileView } from "@/features/profile";
import { AppShell } from "@/widgets/app-shell";

export const metadata: Metadata = { title: "My profile" };

/** Board PublicProfile: how other travellers see you. */
export default function Page() {
  return (
    <AppShell slug="my-profile" label="My profile">
      <Suspense>
        <ProfileView profileRef="me" />
      </Suspense>
    </AppShell>
  );
}
