import type { Metadata } from "next";
import { AccountSettingsScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return <AccountSettingsScreen />;
}
