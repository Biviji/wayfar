import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/features/auth";
import { ASIDES, AuthLayout, TopLink } from "@/widgets/auth-layout";

export const metadata: Metadata = { title: "Log in" };

export default function Page() {
  return (
    <AuthLayout
      slug="login"
      label="Log in"
      aside={ASIDES.explore}
      topBar={<TopLink text="New to Wayfar?" href="/register" label="Create an account" />}
    >
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthLayout>
  );
}
