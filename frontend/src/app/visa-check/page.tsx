import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/widgets/app-shell";
import { VisaCheckPage } from "@/widgets/visa-check";

export const metadata: Metadata = {
  title: "Visa check",
  description: "See what you need to enter any country with your passport.",
};

export default function Page() {
  return (
    <AppShell slug="visa-check" label="Visa check" active="visa-check">
      <Suspense>
        <VisaCheckPage />
      </Suspense>
    </AppShell>
  );
}
