import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchView } from "@/features/profile";

export const metadata: Metadata = { title: "Search" };

/** Board Search: travellers and countries. */
export default function Page() {
  return (
    <Suspense>
      <SearchView />
    </Suspense>
  );
}
