import { redirect } from "next/navigation";

/** The saved lists tab lives on the profile page now. */
export default function Page() {
  redirect("/u/me?tab=lists");
}
