import type { Metadata } from "next";
import { CookiePolicyScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Cookie policy" };

export default function Page() {
  return <CookiePolicyScreen />;
}
