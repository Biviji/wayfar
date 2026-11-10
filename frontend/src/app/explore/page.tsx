import type { Metadata } from "next";
import { ExploreScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Explore" };

export default function Page() {
  return <ExploreScreen />;
}
