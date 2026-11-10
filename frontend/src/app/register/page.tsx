import type { Metadata } from "next";
import { RegisterScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Create account" };

export default function Page() {
  return <RegisterScreen />;
}
