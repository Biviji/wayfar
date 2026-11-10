import type { Metadata } from "next";
import { PrivacyPolicyScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Privacy policy" };

export default function Page() {
  return <PrivacyPolicyScreen />;
}
