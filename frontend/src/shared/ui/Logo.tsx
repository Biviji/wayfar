import { cn } from "@/shared/lib/cn";

interface LogoMarkProps {
  size?: number;
  className?: string;
}

/** The Wayfar compass icon. Corner radius is 22 % of its size (docs/DESIGN-TOKENS.md). */
export function LogoMark({ size = 32, className }: LogoMarkProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny static SVG, no optimisation needed
    <img
      src="/wayfar-icon.svg"
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className={cn("block shrink-0", className)}
      style={{ width: size, height: size, borderRadius: size * 0.22 }}
    />
  );
}

interface LogoProps extends LogoMarkProps {
  textClassName?: string;
}

/** Icon + "Wayfar" word mark. */
export function Logo({ size = 32, className, textClassName }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark size={size} />
      <span className={cn("text-xl font-bold tracking-[-0.02em] text-ink", textClassName)}>
        Wayfar
      </span>
    </span>
  );
}
