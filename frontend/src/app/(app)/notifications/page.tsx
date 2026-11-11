import { redirect } from "next/navigation";

/** Notifications open as a panel from the bell; old links land on the full followers list. */
export default function Page() {
  redirect("/u/me/followers");
}
