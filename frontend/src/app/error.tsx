"use client";

import { useEffect } from "react";
import { reportError } from "@/shared/lib/monitoring";
import { ApiError } from "@/shared/api/client";
import { OfflineState, useOffline } from "@/shared/ui/states";
import { PublicStatePage, ServerErrorState } from "@/widgets/error-pages";

/**
 * wayfar-states State500: something broke while showing a page. A lost connection gets the
 * offline state instead. The error goes to the console and the error reports (shared/lib/
 * monitoring); the traveller sees no technical details.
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
    reportError(error);
  }, [error]);

  const offline = useOffline();
  const network = offline || (error instanceof ApiError && error.status === 0);

  return (
    <PublicStatePage>
      {network ? <OfflineState onRetry={retry} /> : <ServerErrorState onRetry={retry} />}
    </PublicStatePage>
  );
}
