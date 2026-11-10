import type { Metadata } from "next";
import { FollowingFeedScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Following feed" };

export default function Page() {
  return <FollowingFeedScreen />;
}
