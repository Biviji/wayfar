import type { Metadata } from "next";
import { FeedView } from "@/features/trips";

export const metadata: Metadata = { title: "Following" };

/** Board Feed: trips from travellers you follow. */
export default function Page() {
  return <FeedView />;
}
