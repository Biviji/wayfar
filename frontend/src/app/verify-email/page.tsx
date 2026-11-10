import type { Metadata } from "next";
import { VerifyEmailScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Verify email" };

export default function Page() {
  return <VerifyEmailScreen />;
}
