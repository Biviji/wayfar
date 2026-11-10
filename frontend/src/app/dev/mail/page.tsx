import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DevMailbox } from "./DevMailbox";

export const metadata: Metadata = { title: "Dev inbox" };

/** Development-only inbox: every email the backend "sends" (codes, reset links) shows up here. */
export default function DevMailPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <DevMailbox />;
}
