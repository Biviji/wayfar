import type { Metadata } from "next";
import { TravelProfileScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Travel profile (step 2)" };

export default function Page() {
  return <TravelProfileScreen />;
}
