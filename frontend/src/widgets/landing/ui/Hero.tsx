import type { CSSProperties } from "react";
import Link from "next/link";
import { visaDataset } from "@/features/visa";
import { routes } from "@/shared/config/routes";
import { cn } from "@/shared/lib/cn";
import { ArrowRightIcon, Container } from "@/shared/ui";
import { HeroActions } from "./HeroActions";
import { HeroMockup } from "./HeroMockup";
import styles from "./landing.module.css";

const words = ["Travel", "planning", "that", "starts", "with"];

const delay = (d: string) => ({ "--d": d }) as CSSProperties;

export function Hero() {
  return (
    <section className="relative -mt-[76px] overflow-hidden pt-[132px] pb-24">
      <div aria-hidden="true" className={styles.heroGlow} />
      <Container className="relative flex flex-col items-center gap-[22px] text-center">
        <Link
          href={routes.visaCheck}
          className={cn(
            "inline-flex items-center gap-2.5 rounded-full border border-border-public py-[5px] pr-3.5 pl-[5px] text-[13px] text-ink",
            styles.glass,
            styles.enter,
          )}
          style={delay("0s")}
        >
          <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-white">
            New
          </span>
          <span>Visa checks for {visaDataset.passportCount} passports</span>
          <ArrowRightIcon size={13} className="text-muted" />
        </Link>

        <h1 className="m-0 max-w-[900px] text-[clamp(44px,7vw,84px)] leading-[1.04] font-bold tracking-[-0.02em] text-heading-2">
          {/* Screen readers get the plain sentence; the animated words are visual only. */}
          <span className="sr-only">Travel planning that starts with your passport</span>
          <span aria-hidden="true">
            {words.map((word, i) => (
              <span key={word}>
                <span className={styles.word} style={{ "--i": i } as CSSProperties}>
                  {word}
                </span>{" "}
              </span>
            ))}
            <span
              className={cn(styles.wordInline, styles.gradientText)}
              style={{ "--i": words.length } as CSSProperties}
            >
              your passport
            </span>
          </span>
        </h1>

        <p
          className={cn("m-0 max-w-[600px] text-lg leading-relaxed text-text", styles.enter)}
          style={delay(".55s")}
        >
          See which visas and documents you need for any country, then keep the itinerary, bookings
          and travel companions in one place.
        </p>

        <HeroActions />

        <span className={cn("text-xs text-muted", styles.enter)} style={delay(".85s")}>
          Free to use · No credit card · Works offline
        </span>
      </Container>

      <Container className="relative mt-16">
        <HeroMockup />
      </Container>
    </section>
  );
}
