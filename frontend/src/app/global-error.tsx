"use client";

import { useEffect } from "react";
import { reportError } from "@/shared/lib/monitoring";
import { ServerErrorState } from "@/widgets/error-pages";
import "./globals.css";

/**
 * Last resort when even the root layout fails: it replaces the whole document, so it loads the
 * styles itself and shows the 500 state without the site's header and footer.
 */
export default function GlobalError({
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
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          padding: "48px 16px",
          boxSizing: "border-box",
          background: "var(--bg)",
          color: "var(--ink)",
          fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
        }}
      >
        <ServerErrorState onRetry={retry} />
      </body>
    </html>
  );
}
