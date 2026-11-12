"use client";

import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import { CheckIcon } from "./icons";
import styles from "./stepper.module.css";

export interface Step {
  label: string;
  /** Where the step lives; steps without one can't be opened yet. */
  href?: string;
}

const STEP = 70; // px per step (see .step in the CSS)

/**
 * The step each flow showed last. Every page renders its own Stepper, so a new one starts
 * where the previous page's left off and glides from there: no jump, no flash.
 */
const lastShown = new Map<string, number>();

/**
 * Numbered steps with the current one highlighted (boards Main, Organize, Plan, Travel:
 * Create → Organize → Plan → Travel). Earlier steps show a tick; steps with an `href` link.
 * Moving to another step slides the highlight and fills the line, like the sidebar pill.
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
  /** Steppers with the same `flow` animate from one to the next. */
  flow?: string;
}) {
  const fill = useRef<HTMLSpanElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const from = lastShown.get(flow);
    lastShown.set(flow, current);
    const f = fill.current;
    const b = bubble.current;
    if (!f || !b || from === undefined || from === current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // start where the last page was, then let the CSS transition carry it over
    f.style.transition = b.style.transition = "none";
    f.style.width = `${from * STEP}px`;
    b.style.transform = `translateX(${from * STEP}px)`;
    void b.offsetWidth;
    f.style.transition = b.style.transition = "";
    f.style.width = `${current * STEP}px`;
    b.style.transform = `translateX(${current * STEP}px)`;
  }, [flow, current]);

  return (
    <nav aria-label={label} className={styles.stepper}>
      <div className={styles.rail} style={{ width: steps.length * STEP }}>
        <span
          className={styles.track}
          aria-hidden="true"
          style={{ width: (steps.length - 1) * STEP }}
        />
        <span
          ref={fill}
          className={styles.fill}
          aria-hidden="true"
          style={{ width: current * STEP }}
        />
        <span
          ref={bubble}
          className={styles.bubble}
          aria-hidden="true"
          style={{ transform: `translateX(${current * STEP}px)` }}
        />
        <ol className={styles.list}>
          {steps.map((step, i) => {
            const state = i < current ? "done" : i === current ? "current" : "next";
            const content = (
              <>
                <span className={styles.dot} aria-hidden="true">
                  {state === "done" ? <CheckIcon size={12} /> : i + 1}
                </span>
                <span className={styles.label}>{step.label}</span>
                {state === "done" ? <span className="sr-only"> (done)</span> : null}
              </>
            );
            return (
              <li key={step.label} className={styles.step} data-state={state}>
                {step.href && state !== "current" ? (
                  <Link href={step.href} className={styles.link}>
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
