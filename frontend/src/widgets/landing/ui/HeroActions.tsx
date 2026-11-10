"use client";

import { useState, type CSSProperties } from "react";
import { routes } from "@/shared/config/routes";
import { cn } from "@/shared/lib/cn";
import { ArrowRightIcon, ButtonLink, ShieldCheckIcon } from "@/shared/ui";
import styles from "./landing.module.css";

type Audience = "solo" | "group";

const options: { value: Audience; label: string }[] = [
  { value: "solo", label: "I travel solo" },
  { value: "group", label: "I travel with others" },
];

/** "I travel solo / with others" switch + the two hero CTAs. The choice is carried into sign-up. */
export function HeroActions() {
  const [audience, setAudience] = useState<Audience>("solo");
  const registerHref = audience === "group" ? `${routes.register}?travel=group` : routes.register;

  return (
    <>
      <div
        role="group"
        aria-label="How do you travel?"
        className={cn(
          "flex rounded-full border border-border-public p-1 text-[13px] font-semibold",
          styles.glassSoft,
          styles.enter,
        )}
        style={{ "--d": ".65s" } as CSSProperties}
      >
        {options.map((option) => {
          const active = audience === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => setAudience(option.value)}
              className={cn(
                "cursor-pointer rounded-full border-0 px-[18px] py-2 font-semibold transition-colors",
                active ? "bg-accent text-white" : "bg-transparent text-text hover:text-ink",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <div
        className={cn("flex flex-wrap justify-center gap-2.5", styles.enter)}
        style={{ "--d": ".75s" } as CSSProperties}
      >
        <ButtonLink href={registerHref} pill size="lg">
          Start planning free <ArrowRightIcon size={15} />
        </ButtonLink>
        <ButtonLink
          href={routes.visaCheck}
          pill
          size="lg"
          variant="secondary"
          className="px-[22px]"
        >
          <ShieldCheckIcon size={16} />
          Check a visa
        </ButtonLink>
      </div>
    </>
  );
}
