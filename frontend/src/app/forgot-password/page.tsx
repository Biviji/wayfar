import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/features/auth";
import { ASIDES, AuthLayout, TopLink } from "@/widgets/auth-layout";

export const metadata: Metadata = { title: "Forgot password" };

export default function Page() {
  return (
    <AuthLayout
      slug="forgot-password"
      label="Forgot password"
      aside={ASIDES.reset}
      topBar={<TopLink text="Remembered it?" href="/login" label="Log in" />}
    >
      <ForgotPasswordForm />
    </AuthLayout>
  );
}
