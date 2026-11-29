import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterForm } from "@/features/auth";
import { ASIDES, AuthLayout, TopLink } from "@/widgets/auth-layout";

export const metadata: Metadata = { title: "Create account" };

export default function Page() {
  return (
    <AuthLayout
      slug="register"
      label="Create account"
      aside={ASIDES.signUp}
      topBar={<TopLink text="Already have an account?" href="/login" label="Log in" />}
      contentPadding="8px 16px 40px"
    >
      <Suspense>
        <RegisterForm />
      </Suspense>
    </AuthLayout>
  );
}
