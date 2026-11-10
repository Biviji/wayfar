import { redirect } from "next/navigation";

/** The countries tab lives on the profile page now. */
export default function Page() {
  redirect("/u/me?tab=countries");
}
