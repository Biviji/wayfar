import type { Metadata } from "next";
import { MyCountriesScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Profile · Countries" };

export default function Page() {
  return <MyCountriesScreen />;
}
