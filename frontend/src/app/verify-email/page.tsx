import type { Metadata } from "next";
import { VerifyEmailForm } from "@/features/auth";
import { ASIDES, AuthLayout } from "@/widgets/auth-layout";
import { SignedInAs } from "@/widgets/onboarding";

export const metadata: Metadata = { title: "Verify your email" };

export default function Page() {
  return (
    <AuthLayout
      slug="verify-email"
      label="Verify your email"
      aside={ASIDES.explore}
      topBar={<SignedInAs />}
    >
      <VerifyEmailForm />
    </AuthLayout>
  );
}
