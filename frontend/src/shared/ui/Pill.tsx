import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

export type PillTone = "success" | "violet" | "info" | "warning" | "danger" | "accent";

const tones: Record<PillTone, string> = {
  success: "bg-free-bg text-free",
  violet: "bg-evisa-bg text-evisa",
  info: "bg-accent-soft-2 text-arrival",
  warning: "bg-required-bg text-required",
  danger: "bg-denied-bg text-denied",
  accent: "bg-accent text-white",
};

interface PillProps {
  tone: PillTone;
  children: ReactNode;
  className?: string;
}

/** Small rounded label (status chips). Minimum text size 12px. */
export function Pill({ tone, children, className }: PillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
