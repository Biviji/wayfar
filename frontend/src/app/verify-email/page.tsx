import type { Metadata } from "next";
import { VerifyEmailForm } from "@/features/auth";
import { ASIDES, AuthLayout, TopLink } from "@/widgets/auth-layout";

export const metadata: Metadata = { title: "Verify your email" };

export default function Page() {
  return (
    <AuthLayout
      slug="verify-email"
      label="Verify your email"
      aside={ASIDES.explore}
      topBar={<TopLink text="Already have an account?" href="/login" label="Log in" />}
    >
      <VerifyEmailForm />
    </AuthLayout>
  );
}
