import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordForm } from "@/features/auth";
import { ASIDES, AuthLayout, TopLink } from "@/widgets/auth-layout";

export const metadata: Metadata = { title: "Set a new password" };

export default function Page() {
  return (
    <AuthLayout
      slug="new-password"
      label="Set a new password"
      aside={ASIDES.reset}
      topBar={<TopLink text="Remembered it?" href="/login" label="Log in" />}
    >
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </AuthLayout>
  );
}
