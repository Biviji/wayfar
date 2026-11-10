import type { Metadata } from "next";
import { TermsOfUseScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Terms of use" };

export default function Page() {
  return <TermsOfUseScreen />;
}
