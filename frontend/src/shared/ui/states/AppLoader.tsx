import styles from "./motion.module.css";

/**
 * wayfar-states StateLoading: the logo in a white disc inside a turning ring, nothing else on
 * screen. Screen readers hear "Loading Wayfar…".
 */
export function AppLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "radial-gradient(50% 42% at 50% 50%, var(--loader-glow) 0%, var(--bg) 72%)",
      }}
    >
      <span className="sr-only">Loading Wayfar…</span>
      <div aria-hidden="true" style={{ position: "relative", width: 132, height: 132 }}>
        <svg
          viewBox="0 0 132 132"
          width="132"
          height="132"
          style={{ position: "absolute", inset: 0 }}
        >
          <defs>
            <linearGradient id="wf-loader-ring" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="var(--loader-from)" />
              <stop offset="1" stopColor="var(--accent)" />
            </linearGradient>
          </defs>
          <circle cx="66" cy="66" r="60" fill="none" stroke="var(--loader-track)" strokeWidth="5" />
          <circle
            className={styles.spin}
            cx="66"
            cy="66"
            r="60"
            fill="none"
            stroke="url(#wf-loader-ring)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray="120 257"
          />
        </svg>
        <div
          style={{
            position: "absolute",
            inset: 20,
            borderRadius: "50%",
            background: "var(--surface)",
            boxShadow: "0 12px 32px rgba(30, 99, 233, 0.16), 0 1px 2px rgba(27, 31, 36, 0.06)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- the small static logo */}
          <img src="/wayfar-icon.svg" alt="" width={62} height={40} style={{ width: 62 }} />
        </div>
      </div>
    </div>
  );
}
