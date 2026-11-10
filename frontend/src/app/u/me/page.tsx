import type { Metadata } from "next";
import { MyProfileScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "My profile" };

export default function Page() {
  return <MyProfileScreen />;
}
