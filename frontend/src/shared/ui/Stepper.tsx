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
const DURATION = 520;
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)"; // the sidebar pill's spring

/** The step each flow showed last (for moves the Stepper didn't start, e.g. Back). */
const lastShown = new Map<string, number>();
/**
 * The glide a click started. Each page renders its own Stepper, so the next page's one
 * carries on from the same moment: one unbroken motion across the page change.
 */
const glides = new Map<string, { from: number; to: number; start: number }>();
const startGlide = (flow: string, from: number, to: number) =>
  glides.set(flow, { from, to, start: performance.now() });
const sinceStart = (start: number) => performance.now() - start;

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const stateOf = (i: number, current: number) =>
  i < current ? "done" : i === current ? "current" : "next";

/**
 * Numbered steps with the current one highlighted (boards Main, Organize, Plan, Travel:
 * Create → Organize → Plan → Travel). Earlier steps show a tick; steps with an `href` link.
 * Clicking a step slides the highlight and fills the line straight away, like the sidebar
 * pill, while the next page loads.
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
  const list = useRef<HTMLOListElement>(null);

  /** Slide from step `from` to `to`, `elapsed` ms into the motion. */
  function slide(from: number, to: number, elapsed = 0) {
    const f = fill.current;
    const b = bubble.current;
    if (!f || !b) return;
    const options = { duration: DURATION, easing: EASE, fill: "forwards" as const };
    const anims = [
      b.animate(
        [
          { transform: `translateX(${from * STEP}px)` },
          { transform: `translateX(${to * STEP}px)` },
        ],
        options,
      ),
      f.animate([{ width: `${from * STEP}px` }, { width: `${to * STEP}px` }], options),
    ];
    for (const a of anims) a.currentTime = elapsed;
  }

  /** Mark the steps as if `at` were the current one (labels and dots fade over). */
  function mark(at: number) {
    list.current?.querySelectorAll<HTMLElement>("[data-step]").forEach((li, i) => {
      li.dataset.state = stateOf(i, at);
    });
  }

  // On showing (a new page, or a kept page shown again): settle on `current`, and carry on
  // the glide that brought us here.
  useLayoutEffect(() => {
    for (const el of [fill.current, bubble.current]) el?.getAnimations().forEach((a) => a.cancel());
    mark(current);
    const from = lastShown.get(flow);
    lastShown.set(flow, current);
    if (reduced()) return;
    const g = glides.get(flow);
    const elapsed = g ? sinceStart(g.start) : Infinity;
    if (g && g.to === current && elapsed < DURATION) {
      slide(g.from, current, elapsed);
    } else if (from !== undefined && from !== current) {
      slide(from, current);
    }
  }, [flow, current]);

  function go(e: MouseEvent<HTMLAnchorElement>, to: number) {
    // a new tab or window: this page stays
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    lastShown.set(flow, to);
    if (reduced()) return;
    startGlide(flow, current, to);
    slide(current, to);
    mark(to);
  }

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
        <ol ref={list} className={styles.list}>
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
