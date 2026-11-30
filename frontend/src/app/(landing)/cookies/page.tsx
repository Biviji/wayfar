import type { Metadata } from "next";
import { COOKIES, LegalPage } from "@/widgets/legal";

export const metadata: Metadata = {
  title: "Cookie policy",
  description: "The cookies and browser storage Wayfar uses: only what's needed to run it.",
};

export default function Page() {
  return <LegalPage doc={COOKIES} path="/cookies" />;
}
