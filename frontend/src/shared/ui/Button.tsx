import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/cn";

type Variant = "primary" | "secondary" | "ghost";
type Size = "sm" | "md" | "lg";

interface ButtonStyleOptions {
  variant?: Variant;
  size?: Size;
  /** Pill shape (primary CTAs on public pages). */
  pill?: boolean;
}

const base =
  "inline-flex items-center justify-center gap-2.5 whitespace-nowrap font-semibold box-border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-white hover:bg-accent-hover",
  secondary: "bg-surface text-ink-strong border border-border-strong hover:bg-bg",
  ghost: "bg-transparent text-ink hover:bg-accent-soft",
};

const sizes: Record<Size, string> = {
  sm: "h-10 px-[18px] text-[13px]",
  md: "h-10 px-5 text-sm",
  lg: "h-12 px-6 text-sm",
};

export function buttonStyles({
  variant = "primary",
  size = "md",
  pill = false,
}: ButtonStyleOptions = {}) {
  return cn(base, variants[variant], sizes[size], pill ? "rounded-full" : "rounded-md");
}

type ButtonProps = ComponentProps<"button"> & ButtonStyleOptions;

export function Button({ variant, size, pill, className, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonStyles({ variant, size, pill }), className)}
      {...props}
    />
  );
}

type ButtonLinkProps = ComponentProps<typeof Link> & ButtonStyleOptions;

/** A link styled as a button — use for navigation, keep <Button> for actions. */
export function ButtonLink({ variant, size, pill, className, ...props }: ButtonLinkProps) {
  return <Link className={cn(buttonStyles({ variant, size, pill }), className)} {...props} />;
}
