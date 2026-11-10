import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileView } from "@/features/profile";
import { AppShell } from "@/widgets/app-shell";

export const metadata: Metadata = { title: "Traveller" };

/** Board OtherProfile: another traveller's public profile. */
export default function Page({ params }: PageProps<"/u/[username]">) {
  return (
    <AppShell slug="traveller" label="Traveller">
      <Suspense>
        <Traveller params={params} />
      </Suspense>
    </AppShell>
  );
}

async function Traveller({ params }: Pick<PageProps<"/u/[username]">, "params">) {
  const { username } = await params;
  return <ProfileView profileRef={decodeURIComponent(username)} />;
}
