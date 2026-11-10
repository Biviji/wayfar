import type { Metadata } from "next";
import { SavedScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Saved" };

export default function Page() {
  return <SavedScreen />;
}
