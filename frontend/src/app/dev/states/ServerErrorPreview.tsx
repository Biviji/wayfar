"use client";

import { OfflineState } from "@/shared/ui/states";
import { PublicStatePage, ServerErrorState } from "@/widgets/error-pages";

/** The 500 page as error.tsx shows it (Try again reloads the preview). */
export function ServerErrorPreview() {
  return (
    <PublicStatePage>
      <ServerErrorState onRetry={() => window.location.reload()} />
    </PublicStatePage>
  );
}

/** The offline state as the app shows it. */
export function OfflinePreview() {
  return <OfflineState onRetry={() => window.location.reload()} />;
}
