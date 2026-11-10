import type { Metadata } from "next";
import { NewPasswordScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Set a new password" };

export default function Page() {
  return <NewPasswordScreen />;
}
