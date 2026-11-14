"use client";

import { RefreshIcon } from "../icons";
import { NoSignalArt } from "./illustrations";
import { StateMessage } from "./StateMessage";

/** wayfar-states StateOffline: shown in the app's content area while there's no connection. */
export function OfflineState({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="status" aria-live="polite" style={{ display: "flex", flexGrow: 1 }}>
      <StateMessage
        illustration={<NoSignalArt />}
        kicker="No connection"
        tone="warning"
        title="You're offline"
        text="Check your connection. Your downloaded trips still work."
        actions={[
          { label: "Try again", onClick: onRetry, primary: true, icon: <RefreshIcon size={16} /> },
        ]}
      />
    </div>
  );
}
