import type { Metadata } from "next";
import { InvitePage } from "@/widgets/invite-page";

export const metadata: Metadata = { title: "Trip invite", robots: { index: false } };

/** An invite link from email: open without logging in (the token is the secret). */
export default async function Page({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  return <InvitePage token={token} />;
}
