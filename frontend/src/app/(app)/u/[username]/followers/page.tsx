import type { Metadata } from "next";
import { Suspense } from "react";
import { PeopleView } from "@/features/profile";

export const metadata: Metadata = { title: "Followers" };

/** Board Followers for any traveller (`?tab=following` for the people they follow). */
export default function Page({ params }: PageProps<"/u/[username]/followers">) {
  return (
    <Suspense>
      <People params={params} />
    </Suspense>
  );
}

async function People({ params }: Pick<PageProps<"/u/[username]/followers">, "params">) {
  const { username } = await params;
  return <PeopleView profileRef={decodeURIComponent(username)} />;
}
