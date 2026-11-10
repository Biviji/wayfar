import type { Metadata } from "next";
import { ForgotPasswordScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Forgot password" };

export default function Page() {
  return <ForgotPasswordScreen />;
}
