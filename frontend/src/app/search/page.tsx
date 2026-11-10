import type { Metadata } from "next";
import { SearchScreen } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Search results" };

export default function Page() {
  return <SearchScreen />;
}
