import type { Metadata } from "next";
import { Suspense } from "react";
import { HelpCenter } from "@/widgets/help-center";

export const metadata: Metadata = {
  title: "Help centre",
  description:
    "Answers about visa results, planning trips, documents, profiles and your account on Wayfar.",
};

export default function Page() {
  return (
    <Suspense>
      <HelpCenter />
    </Suspense>
  );
}
