import Link from "next/link";
import { CheckIcon } from "./icons";
import styles from "./stepper.module.css";

export interface Step {
  label: string;
  /** Where the step lives; steps without one can't be opened yet. */
  href?: string;
}

/**
 * Numbered steps with the current one highlighted (boards Main, Organize, Plan, Travel:
 * Create → Organize → Plan → Travel). Earlier steps show a tick. Steps with an `href` link.
 */
export function Stepper({
  steps,
  current,
  label,
}: {
  steps: Step[];
  /** 0-based index of the step this page is. */
  current: number;
  label: string;
}) {
  return (
    <nav aria-label={label} className={styles.stepper}>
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
    </nav>
  );
}
