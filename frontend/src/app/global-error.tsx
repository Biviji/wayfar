"use client";

/**
 * Last resort when even the root layout fails. It replaces the whole document, so it can't
 * rely on the app's CSS: plain inline styles with the token colours.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f6f7f9",
          color: "#1b1f24",
          fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
          textAlign: "center",
          padding: 16,
        }}
      >
        <main style={{ maxWidth: 460, display: "flex", flexDirection: "column", gap: 12 }}>
          <span
            style={{
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "#1e63e9",
            }}
          >
            Wayfar
          </span>
          <h1 style={{ margin: 0, fontSize: 26, color: "#3a3f47" }}>
            Something went wrong on our side
          </h1>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: "#4a5361" }}>
            We couldn&apos;t load Wayfar. Try again in a moment.
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 8 }}>
            <button
              type="button"
              onClick={() => retry()}
              style={{
                height: 40,
                padding: "0 20px",
                border: 0,
                borderRadius: 999,
                background: "#1e63e9",
                color: "#fff",
                font: "600 13px Inter, system-ui, sans-serif",
                cursor: "pointer",
              }}
            >
              Try again
            </button>
            {/* a full reload on purpose: the app itself is what failed */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              style={{
                height: 40,
                padding: "0 20px",
                boxSizing: "border-box",
                display: "inline-flex",
                alignItems: "center",
                border: "1px solid #dde3eb",
                borderRadius: 999,
                background: "#fff",
                color: "#1b1f24",
                font: "600 13px Inter, system-ui, sans-serif",
                textDecoration: "none",
              }}
            >
              Go to the home page
            </a>
          </div>
          {error.digest ? (
            <p style={{ margin: "4px 0 0", fontSize: 12, color: "#4a5361" }}>
              Error code: {error.digest}
            </p>
          ) : null}
        </main>
      </body>
    </html>
  );
}
