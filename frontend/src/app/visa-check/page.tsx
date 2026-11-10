import type { Metadata } from "next";
import { VisaCheckScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Visa check" };

export default function Page() {
  return <VisaCheckScreen />;
}
