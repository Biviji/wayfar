import type { Metadata } from "next";
import { AcceptInviteScreen, SAMPLE_PARAMS } from "@/widgets/prototype";

export const metadata: Metadata = { title: "Accept trip invite" };

/** Sample data until the API exists. */
export function generateStaticParams() {
  return [{ token: SAMPLE_PARAMS.token }];
}

export default function Page() {
  return <AcceptInviteScreen />;
}
