import type { CSSProperties } from "react";
import { cn } from "@/shared/lib/cn";
import { CheckIcon, CloseIcon, Container } from "@/shared/ui";
import { SectionHeading } from "./SectionHeading";
import styles from "./landing.module.css";

const delay = (d: number) => ({ "--d": `${d}s` }) as CSSProperties;

const steps = [
  { n: "01", title: "Add your passport", text: "Citizenship and expiry date, when you sign up." },
  {
    n: "02",
    title: "Pick where and when",
    text: "We check visas, validity rules and entry forms for your dates.",
  },
  {
    n: "03",
    title: "Plan and go",
    text: "Build the itinerary, invite companions, keep every booking with it.",
  },
];

const before = [
  "Embassy websites in five tabs",
  "Booking emails lost in the inbox",
  "Passport photo in the camera roll",
  "Itinerary in a shared note nobody updates",
];

const after = [
  "Visa answer for your passport in seconds",
  "Every booking attached to the right day",
  "Documents encrypted, next to the trip they belong to",
  "One plan that everyone on the trip sees",
];

export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="px-[max(16px,2vw)] pb-28">
      <div
        data-reveal="scale"
        className="relative mx-auto max-w-[1240px] overflow-hidden rounded-4xl bg-night py-[88px]"
      >
        <div aria-hidden="true" className={cn("absolute inset-0", styles.nightPanelGlow)} />
        <Container className="relative flex flex-col gap-12">
          <div data-reveal className="max-w-[640px]">
            <SectionHeading
              id="how-title"
              onDark
              eyebrow="How it works"
              title="Tell us your passport once. We handle the paperwork questions."
            />
          </div>

          <ol className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4 p-0">
            {steps.map((step, i) => (
              <li
                key={step.n}
                data-reveal
                className={cn(styles.card, styles.dark, "gap-3 rounded-2xl p-6")}
                style={delay(i * 0.1)}
              >
                <span
                  aria-hidden="true"
                  className={styles.beam}
                  style={{ animationDelay: `${-2 * (i + 1)}s` }}
                />
                <span aria-hidden="true" className={styles.lines} />
                <span
                  aria-hidden="true"
                  className={cn(
                    "text-5xl leading-none font-bold tracking-[-0.03em]",
                    styles.stepNumber,
                  )}
                >
                  {step.n}
                </span>
                <span className="text-[17px] font-semibold text-on-night">{step.title}</span>
                <span className="text-sm leading-relaxed text-on-night-muted">{step.text}</span>
              </li>
            ))}
          </ol>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-4">
            <div
              data-reveal
              className={cn(styles.card, styles.dark, styles.darkDashed, "gap-3.5 rounded-2xl p-7")}
              style={delay(0.3)}
            >
              <span aria-hidden="true" className={styles.dots} />
              <h3 className="m-0 text-[13px] font-semibold text-on-night-label">Before</h3>
              <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
                {before.map((item) => (
                  <li key={item} className="flex items-center gap-2.5 text-sm text-on-night-muted">
                    <CloseIcon size={14} className="text-night-red" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div
              data-reveal
              className={cn(
                styles.card,
                styles.dark,
                styles.darkHighlight,
                "gap-3.5 rounded-2xl p-7",
              )}
              style={delay(0.4)}
            >
              <span aria-hidden="true" className={styles.beam} />
              <span
                aria-hidden="true"
                className={cn(styles.glow, styles.glowNight)}
                style={{ right: -100, bottom: -140 }}
              />
              <h3 className="m-0 text-[13px] font-semibold text-on-night-soft">With Wayfar</h3>
              <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
                {after.map((item) => (
                  <li key={item} className="flex items-center gap-2.5 text-sm text-on-night">
                    <CheckIcon size={14} className="text-night-green" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Container>
      </div>
    </section>
  );
}
