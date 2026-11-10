import type { Metadata } from "next";
import { HelpCenterScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Help centre" };

export default function Page() {
  return <HelpCenterScreen />;
}
