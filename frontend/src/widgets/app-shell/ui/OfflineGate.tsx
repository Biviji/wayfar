"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { OfflineState, useOffline } from "@/shared/ui/states";

/**
 * The app's pages, or the offline state while the browser has no connection. When it comes
 * back, the page returns by itself and TanStack Query reloads its data (refetch on reconnect);
 * "Try again" reloads what's on screen right away.
 */
export function OfflineGate({ children }: { children: ReactNode }) {
  const offline = useOffline();
  const client = useQueryClient();
  if (!offline) return <>{children}</>;
  return <OfflineState onRetry={() => void client.refetchQueries({ type: "active" })} />;
}
