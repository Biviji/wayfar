import type { Metadata } from "next";
import { NotificationCenterScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Notifications" };

export default function Page() {
  return <NotificationCenterScreen />;
}
