import type { Metadata } from "next";
import { CreateTripScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "1 · Create your trip" };

export default function Page() {
  return <CreateTripScreen />;
}
