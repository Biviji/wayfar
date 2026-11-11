import type { Metadata } from "next";
import { SettingsPage } from "@/widgets/settings-page";

export const metadata: Metadata = { title: "Settings" };

/** Board Settings. */
export default function Page() {
  return <SettingsPage />;
}
