import type { Metadata } from "next";
import { PRIVACY, LegalPage } from "@/widgets/legal";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "How Wayfar collects, uses and protects your data, who it goes to and how long it's kept.",
};

export default function Page() {
  return <LegalPage doc={PRIVACY} path="/privacy" />;
}
