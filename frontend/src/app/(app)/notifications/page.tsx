import type { Metadata } from "next";
import { NotificationsView } from "@/features/profile";

export const metadata: Metadata = { title: "Notifications" };

/** Boards Notifications / NotificationsEmpty. */
export default function Page() {
  return <NotificationsView />;
}
