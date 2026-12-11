import { redirect } from "next/navigation";

/** Wayfar is English-only for now, so there is nothing to choose here. */
export default function Page() {
  redirect("/settings#documents");
}
