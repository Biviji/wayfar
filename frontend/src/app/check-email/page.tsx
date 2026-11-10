import type { Metadata } from "next";
import { CheckEmailScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Check your inbox" };

export default function Page() {
  return <CheckEmailScreen />;
}
