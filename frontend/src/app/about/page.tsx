import type { Metadata } from "next";
import { AboutWayfarScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "About" };

export default function Page() {
  return <AboutWayfarScreen />;
}
