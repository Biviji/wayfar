import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/cn";

/** Centred page column: max 1160px, side gutter max(16px, 4vw). */
export function Container({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("mx-auto box-border w-full max-w-[1160px] px-[max(16px,4vw)]", className)}
      {...props}
    />
  );
}
