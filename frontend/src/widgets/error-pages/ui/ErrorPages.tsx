"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { ArrowLeftIcon, ExternalIcon, MapIcon, RefreshIcon } from "@/shared/ui/icons";
import { StateMessage, StormArt, WrongTurnArt, type StateAction } from "@/shared/ui/states";
import { PublicFooter } from "@/widgets/public-footer";
import { PublicHeader } from "@/widgets/public-header";

/** The public site's header and footer around a state message, centred in between. */
export function PublicStatePage({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        background: "var(--bg)",
        color: "var(--ink)",
      }}
    >
      <PublicHeader />
      <main
        id="main"
        style={{ flexGrow: 1, display: "flex", padding: "48px 16px", boxSizing: "border-box" }}
      >
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}

/** wayfar-states State404: an unknown address, or notFound() from a page. */
export function NotFoundState() {
  const router = useRouter();
  return (
    <StateMessage
      illustration={<WrongTurnArt />}
      kicker="Error 404"
      title="This page took a wrong turn"
      text="The link may be old, or the page has moved."
      actions={[
        { label: "Go to my trips", href: "/trips", primary: true, icon: <MapIcon size={16} /> },
        {
          label: "Go back",
          // opened straight from a link: nowhere to go back to, so home instead
          onClick: () => (window.history.length > 1 ? router.back() : router.push("/")),
          icon: <ArrowLeftIcon size={16} />,
        },
      ]}
    />
  );
}

/** Where "Service status" goes, when there is a status page (NEXT_PUBLIC_STATUS_URL). */
const STATUS_URL = process.env.NEXT_PUBLIC_STATUS_URL;

/** wayfar-states State500: an unhandled error. No technical details for the traveller. */
export function ServerErrorState({ onRetry }: { onRetry: () => void }) {
  const actions: StateAction[] = [
    { label: "Try again", onClick: onRetry, primary: true, icon: <RefreshIcon size={16} /> },
  ];
  if (STATUS_URL)
    actions.push({
      label: "Service status",
      href: STATUS_URL,
      external: true,
      icon: <ExternalIcon size={16} />,
    });
  return (
    <StateMessage
      illustration={<StormArt />}
      kicker="Error 500"
      tone="danger"
      title="Something went wrong on our side"
      text="We hit some turbulence. Please try again in a moment."
      actions={actions}
      footer={<Link href="/help">Contact support</Link>}
    />
  );
}
