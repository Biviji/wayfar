import type { Metadata } from "next";
import { CheckEmailCard } from "@/features/auth";
import { ASIDES, AuthLayout, TopLink } from "@/widgets/auth-layout";

export const metadata: Metadata = { title: "Check your inbox" };

export default function Page() {
  return (
    <AuthLayout
      slug="check-email"
      label="Check your inbox"
      aside={ASIDES.reset}
      topBar={<TopLink text="Remembered it?" href="/login" label="Log in" />}
    >
      <CheckEmailCard />
    </AuthLayout>
  );
}
