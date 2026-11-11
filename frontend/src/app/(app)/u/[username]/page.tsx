import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfilePage } from "@/widgets/profile-page";

export const metadata: Metadata = { title: "Traveller" };

/** Board OtherProfile: another traveller's public profile. */
export default function Page({ params }: PageProps<"/u/[username]">) {
  return (
    <Suspense>
      <Traveller params={params} />
    </Suspense>
  );
}

async function Traveller({ params }: Pick<PageProps<"/u/[username]">, "params">) {
  const { username } = await params;
  return <ProfilePage profileRef={decodeURIComponent(username)} />;
}
