import type { Metadata } from "next";
import { MyListsScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Profile · Saved lists" };

export default function Page() {
  return <MyListsScreen />;
}
