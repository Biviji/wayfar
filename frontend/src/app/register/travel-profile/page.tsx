import type { Metadata } from "next";
import { SignedInAs, TravelProfileStep } from "@/widgets/onboarding";
import { ASIDES, AuthLayout } from "@/widgets/auth-layout";

export const metadata: Metadata = { title: "Travel profile" };

export default function Page() {
  return (
    <AuthLayout
      slug="travel-profile"
      label="Travel profile"
      aside={ASIDES.passport}
      topBar={<SignedInAs />}
      contentPadding="8px 16px 40px"
    >
      <TravelProfileStep />
    </AuthLayout>
  );
}
