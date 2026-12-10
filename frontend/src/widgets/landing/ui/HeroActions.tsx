import type { CSSProperties } from "react";
import { StartLink } from "@/features/auth";
import { routes } from "@/shared/config/routes";
import { cn } from "@/shared/lib/cn";
import { ButtonLink, ShieldCheckIcon } from "@/shared/ui";
import styles from "./landing.module.css";

/** The two hero CTAs: sign up, or try the visa check first. */
export function HeroActions() {
  return (
    <div
      className={cn("flex flex-wrap justify-center gap-2.5", styles.enter)}
      style={{ "--d": ".65s" } as CSSProperties}
    >
      <StartLink size="lg">Start planning free</StartLink>
      <ButtonLink href={routes.visaCheck} pill size="lg" variant="secondary" className="px-[22px]">
        <ShieldCheckIcon size={16} />
        Check a visa
      </ButtonLink>
    </div>
  );
}
