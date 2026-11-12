"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, type MouseEvent } from "react";
import { CheckIcon } from "./icons";
import styles from "./stepper.module.css";

export interface Step {
  label: string;
  /** Where the step lives; steps without one can't be opened yet. */
  href?: string;
}

const STEP = 70; // px per step (see .step in the CSS)
const FADE = 320; // ms, the colour fade (--fade in the CSS)

/** The step each flow showed last (for moves the Stepper didn't start, e.g. Back). */
const lastShown = new Map<string, number>();
/**
 * The fade a click started. Each page renders its own Stepper, so the next page's one
 * picks the fade up part-way instead of starting it again.
 */
const fades = new Map<string, { from: number; to: number; start: number }>();
const startFade = (flow: string, from: number, to: number) =>
  fades.set(flow, { from, to, start: performance.now() });
const sinceStart = (start: number) => performance.now() - start;

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const stateOf = (i: number, current: number) =>
  i < current ? "done" : i === current ? "current" : "next";

/**
 * Numbered steps with the current one highlighted (boards Main, Organize, Plan, Travel:
 * Create → Organize → Plan → Travel). Earlier steps show a tick; steps with an `href` link.
 * Clicking a step fades the dots and the line to their new colours straight away, while the
 * next page loads.
 */
export function Stepper({
  steps,
  current,
  label,
  flow = label,
}: {
  steps: Step[];
  /** 0-based index of the step this page is. */
  current: number;
  label: string;
  /** Steppers with the same `flow` fade from one to the next. */
  flow?: string;
}) {
  const rail = useRef<HTMLDivElement>(null);

  /** Mark the dots and line segments as if `at` were the current step. */
  function mark(at: number) {
    rail.current?.querySelectorAll<HTMLElement>("[data-step]").forEach((li, i) => {
      li.dataset.state = stateOf(i, at);
    });
    rail.current?.querySelectorAll<HTMLElement>("[data-segment]").forEach((s, i) => {
      s.dataset.on = String(i < at);
    });
  }

  // On showing (a new page, or a kept page shown again): fade from the step shown before,
  // carrying on a fade a click already started.
  useLayoutEffect(() => {
    const el = rail.current;
    const from = lastShown.get(flow);
    lastShown.set(flow, current);
    if (!el || reduced()) return mark(current);
    const f = fades.get(flow);
    const elapsed = f ? sinceStart(f.start) : Infinity;
    const clicked = !!f && f.to === current && elapsed < FADE;
    const start = clicked ? f.from : from;
    if (start === undefined || start === current) return mark(current);
    // show the old colours for a moment, then let the transitions run (part-way in after a click)
    el.style.setProperty("--fade-delay", `${clicked ? -Math.round(elapsed) : 0}ms`);
    el.dataset.instant = "";
    mark(start);
    void el.offsetWidth;
    delete el.dataset.instant;
    mark(current);
  }, [flow, current]);

  function go(e: MouseEvent<HTMLAnchorElement>, to: number) {
    // a new tab or window: this page stays
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    lastShown.set(flow, to);
    startFade(flow, current, to);
    rail.current?.style.setProperty("--fade-delay", "0ms");
    mark(to);
  }

  return (
    <nav aria-label={label} className={styles.stepper}>
      <div ref={rail} className={styles.rail} style={{ width: steps.length * STEP }}>
        {steps.slice(1).map((step, i) => (
          <span
            key={step.label}
            className={styles.segment}
            aria-hidden="true"
            data-segment
            data-on={String(i < current)}
            style={{ left: STEP / 2 + i * STEP, width: STEP }}
          />
        ))}
        <ol className={styles.list}>
          {steps.map((step, i) => {
            const state = stateOf(i, current);
            const content = (
              <>
                <span className={styles.dot} aria-hidden="true">
                  <span className={styles.tick}>
                    <CheckIcon size={12} />
                  </span>
                  <span className={styles.num}>{i + 1}</span>
                </span>
                <span className={styles.label}>{step.label}</span>
                {state === "done" ? <span className="sr-only"> (done)</span> : null}
              </>
            );
            return (
              <li key={step.label} className={styles.step} data-step data-state={state}>
                {step.href && state !== "current" ? (
                  <Link href={step.href} className={styles.link} onClick={(e) => go(e, i)}>
                    {content}
                  </Link>
                ) : (
                  <span
                    className={styles.link}
                    aria-current={state === "current" ? "step" : undefined}
                  >
                    {content}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
