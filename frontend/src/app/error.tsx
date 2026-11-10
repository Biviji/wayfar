"use client";

import { useEffect } from "react";
import { ApiError } from "@/shared/api/client";
import { AlertIcon, RefreshIcon, StatusScreen, useOffline, WifiOffIcon } from "@/shared/ui/states";
import { AppShell } from "@/widgets/app-shell";

/**
 * Something broke while showing a page. A lost connection gets the NetworkError board;
 * anything else a plain "something went wrong" with the error reference for support.
 */
export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const offline = useOffline();
  const network = offline || (error instanceof ApiError && error.status === 0);

  return (
    <AppShell
      active={null}
      slug="error"
      label={network ? "Can't reach Wayfar" : "Something went wrong"}
    >
      {network ? (
        <StatusScreen
          framed
          tone="danger"
          icon={<WifiOffIcon size={26} />}
          title="Can't reach Wayfar"
          code="NETWORK_ERROR"
          actions={[{ label: "Try again", onClick: retry, primary: true, icon: <RefreshIcon /> }]}
        >
          Check your internet connection and try again.
        </StatusScreen>
      ) : (
        <StatusScreen
          tone="danger"
          icon={<AlertIcon size={26} />}
          eyebrow="Error 500"
          title="Something went wrong on our side"
          code={error.digest}
          actions={[
            { label: "Try again", onClick: retry, primary: true, icon: <RefreshIcon /> },
            { label: "Go to my trips", href: "/trips" },
          ]}
        >
          We couldn&apos;t show this page. Try again in a moment. If it keeps happening, send us the
          error code below from the Help page.
        </StatusScreen>
      )}
    </AppShell>
  );
}
