import type { Metadata } from "next";
import { Suspense } from "react";
import { VisaCheckPage } from "@/widgets/visa-check";

export const metadata: Metadata = {
  title: "Visa check",
  description: "See what you need to enter any country with your passport.",
};

export default function Page() {
  return (
    <Suspense>
      <VisaCheckPage />
    </Suspense>
  );
}
