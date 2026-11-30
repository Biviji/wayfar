import type { Metadata } from "next";
import { TERMS, LegalPage } from "@/widgets/legal";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The rules for using Wayfar, including what visa results can and can't tell you.",
};

export default function Page() {
  return <LegalPage doc={TERMS} path="/terms" />;
}
