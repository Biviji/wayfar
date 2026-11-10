import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

interface SectionHeadingProps {
  eyebrow: string;
  title: ReactNode;
  id?: string;
  onDark?: boolean;
}

/** Small uppercase label + large heading used by landing sections. */
export function SectionHeading({ eyebrow, title, id, onDark }: SectionHeadingProps) {
  return (
    <div className="flex flex-col gap-3.5">
      <span
        className={cn(
          "text-xs font-semibold tracking-[0.08em] uppercase",
          onDark ? "text-on-night-label" : "text-muted",
        )}
      >
        {eyebrow}
      </span>
      <h2
        id={id}
        className={cn(
          "m-0 text-[clamp(30px,3.6vw,44px)] leading-[1.12] font-bold tracking-[-0.02em]",
          onDark ? "text-on-night" : "text-heading-2",
        )}
      >
        {title}
      </h2>
    </div>
  );
}
