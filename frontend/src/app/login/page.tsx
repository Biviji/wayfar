import type { Metadata } from "next";
import { LoginScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Log in" };

export default function Page() {
  return <LoginScreen />;
}
