import type { CSSProperties } from "react";
import { routes } from "@/shared/config/routes";
import { cn } from "@/shared/lib/cn";
import { ArrowRightIcon, ButtonLink, ShieldCheckIcon } from "@/shared/ui";
import styles from "./landing.module.css";

/** The two hero CTAs: sign up, or try the visa check first. */
export function HeroActions() {
  return (
    <div
      className={cn("flex flex-wrap justify-center gap-2.5", styles.enter)}
      style={{ "--d": ".65s" } as CSSProperties}
    >
      <ButtonLink href={routes.register} pill size="lg">
        Start planning free <ArrowRightIcon size={15} />
      </ButtonLink>
      <ButtonLink href={routes.visaCheck} pill size="lg" variant="secondary" className="px-[22px]">
        <ShieldCheckIcon size={16} />
        Check a visa
      </ButtonLink>
    </div>
  );
}
