import type { Metadata } from "next";
import { MyTripsScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "My trips" };

export default function Page() {
  return <MyTripsScreen />;
}
