import { redirect } from "next/navigation";

/** Wayfar is English-only for now; currency and home airport live in Travel documents. */
export default function Page() {
  redirect("/settings#documents");
}
