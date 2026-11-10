import type { Metadata } from "next";
import { LanguageRegionScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Settings – language & currency" };

export default function Page() {
  return <LanguageRegionScreen />;
}
