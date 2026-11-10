import type { Metadata } from "next";
import { MapIcon, StatusScreen } from "@/shared/ui/states";
import { AppShell } from "@/widgets/app-shell";

export const metadata: Metadata = { title: "Page not found" };

/** Board NotFound: any unknown address, or a trip that was deleted or made private. */
export default function NotFound() {
  return (
    <AppShell active={null} slug="not-found" label="Page not found">
      <StatusScreen
        icon={<MapIcon />}
        bubble="?"
        eyebrow="Error 404"
        title="This page took a wrong turn"
        actions={[
          { label: "Go to my trips", href: "/trips", primary: true },
          { label: "Check visa rules", href: "/visa-check" },
        ]}
      >
        The page you&apos;re looking for doesn&apos;t exist, or the trip was deleted or made private
        by its owner.
      </StatusScreen>
    </AppShell>
  );
}
