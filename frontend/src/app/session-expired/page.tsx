import type { Metadata } from "next";
import { Suspense } from "react";
import { SessionExpiredCard } from "@/features/auth";
import { ASIDES, AuthLayout, TopLink } from "@/widgets/auth-layout";

export const metadata: Metadata = { title: "Session expired" };

export default function Page() {
  return (
    <AuthLayout
      slug="session-expired"
      label="Session expired"
      aside={ASIDES.welcomeBack}
      topBar={<TopLink text="New to Wayfar?" href="/register" label="Create an account" />}
    >
      <Suspense>
        <SessionExpiredCard />
      </Suspense>
    </AuthLayout>
  );
}
