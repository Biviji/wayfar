import type { Metadata } from "next";
import { HomeFeed } from "@/widgets/home-feed";

export const metadata: Metadata = { title: "Feed" };

/** The home feed, where the logo leads once logged in: what the travellers you follow share. */
export default function Page() {
  return <HomeFeed />;
}
