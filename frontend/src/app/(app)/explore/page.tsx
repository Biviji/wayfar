import { redirect } from "next/navigation";

/**
 * Explore lists places, and there's no place catalogue yet. Until there is, the real way to
 * explore is by entry rules: every destination for your passport, on the visa check.
 */
export default function Page() {
  redirect("/visa-check");
}
