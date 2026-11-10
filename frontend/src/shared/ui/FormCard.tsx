import type { ComponentProps, ReactNode } from "react";

interface FormCardProps extends Omit<ComponentProps<"form">, "style"> {
  maxWidth: number;
  gap?: number;
  padding?: string;
}

/** White card that holds an auth form (sizes differ slightly per board, so they are props). */
export function FormCard({
  maxWidth,
  gap = 24,
  padding = "32px 28px",
  children,
  ...props
}: FormCardProps) {
  return (
    <form
      noValidate
      {...props}
      style={{
        width: "100%",
        maxWidth,
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        gap,
        padding,
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 12,
      }}
    >
      {children}
    </form>
  );
}

/** Plain card (no form), same look. */
export function InfoCard({
  maxWidth,
  gap = 24,
  padding = "32px 28px",
  children,
}: Omit<FormCardProps, keyof ComponentProps<"form">> & { children: ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        maxWidth,
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        gap,
        padding,
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 12,
      }}
    >
      {children}
    </div>
  );
}

/** "Step 1 of 3 · Account" with three bars. */
export function StepIndicator({
  step,
  total,
  label,
}: {
  step: number;
  total: number;
  label: string;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <div style={{ display: "flex", gap: 4 }} aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <div
            key={i}
            style={{
              width: 28,
              height: 4,
              borderRadius: 999,
              background: i < step ? "var(--accent)" : "var(--step-track)",
            }}
          />
        ))}
      </div>
      <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text)" }}>
        Step {step} of {total} · {label}
      </span>
    </div>
  );
}

/** Card heading block: optional step, title, optional alert, description. */
export function CardHeading({
  step,
  title,
  alert,
  tight,
  children,
}: {
  step?: ReactNode;
  title: ReactNode;
  alert?: ReactNode;
  /** Normal line height, for the one-line descriptions on the Log in / Create account boards. */
  tight?: boolean;
  children?: ReactNode;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {step}
      <h1
        style={{
          margin: 0,
          fontSize: 26,
          fontWeight: 700,
          letterSpacing: "-0.02em",
          color: "var(--heading-2)",
        }}
      >
        {title}
      </h1>
      {alert}
      {children ? (
        <p
          style={{
            margin: 0,
            fontSize: 13,
            lineHeight: tight ? "normal" : 1.55,
            color: "var(--text)",
          }}
        >
          {children}
        </p>
      ) : null}
    </div>
  );
}

/** Round or rounded-square icon badge at the top of some cards. */
export function CardIcon({
  children,
  tone = "accent",
  shape = "circle",
}: {
  children: ReactNode;
  tone?: "accent" | "success" | "warning";
  shape?: "circle" | "square";
}) {
  const colors = {
    accent: { bg: "var(--accent-soft)", fg: "var(--accent)" },
    success: { bg: "var(--status-free-bg)", fg: "var(--status-free-text)" },
    warning: { bg: "var(--status-required-bg)", fg: "#B26B00" },
  }[tone];
  const size = shape === "circle" ? 52 : 44;
  return (
    <div
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: shape === "circle" ? "50%" : 10,
        background: colors.bg,
        color: colors.fg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {children}
    </div>
  );
}

/** Grey or blue note box ("The code expires in 10 minutes…"). */
export function NoteBox({
  children,
  tone = "grey",
  icon,
}: {
  children: ReactNode;
  tone?: "grey" | "blue";
  icon: ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: 10,
        padding: "12px 14px",
        background: tone === "blue" ? "var(--accent-soft)" : "var(--bg)",
        borderRadius: 8,
        fontSize: 12,
        lineHeight: 1.5,
        color: tone === "blue" ? "var(--accent-strong)" : "var(--text)",
      }}
    >
      <span style={{ flexShrink: 0, display: "flex", marginTop: 1 }}>{icon}</span>
      <span>{children}</span>
    </div>
  );
}
