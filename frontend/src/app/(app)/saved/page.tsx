import type { Metadata } from "next";
import { SavedView } from "@/features/saved";

export const metadata: Metadata = { title: "Saved" };

/** Boards Saved / SavedEmpty. */
export default function Page() {
  return <SavedView />;
}
