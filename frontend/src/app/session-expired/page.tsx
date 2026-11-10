import type { Metadata } from "next";
import { SessionExpiredScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Session expired" };

export default function Page() {
  return <SessionExpiredScreen />;
}
