import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./stateMessage.module.css";

/** A button or link under a state message (44px pill; primary is the filled one). */
export interface StateAction {
  label: string;
  href?: string;
  /** Opens in a new tab (e.g. the service status page). */
  external?: boolean;
  onClick?: () => void;
  icon?: ReactNode;
  primary?: boolean;
}

/**
 * The wayfar-states error layout (404, 500, offline): illustration, kicker, title, text, actions
 * and an optional line under them. Centred column, 640px wide at most.
 */
export function StateMessage({
  illustration,
  kicker,
  tone = "accent",
  title,
  text,
  actions = [],
  footer,
  headingLevel = 1,
}: {
  illustration: ReactNode;
  kicker: string;
  /** The kicker's colour: accent (404), danger (500), warning (offline), neutral. */
  tone?: "accent" | "danger" | "warning" | "neutral";
  title: string;
  text: ReactNode;
  actions?: StateAction[];
  footer?: ReactNode;
  headingLevel?: 1 | 2;
}) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <section className={styles.state}>
      {illustration}
      <span className={styles.kicker} data-tone={tone}>
        {kicker}
      </span>
      <Heading className={styles.title}>{title}</Heading>
      <p className={styles.text}>{text}</p>
      {actions.length ? (
        <div className={styles.actions}>
          {actions.map((a) => {
            const cls = a.primary ? styles.primary : styles.secondary;
            const body = (
              <>
                {a.icon}
                {a.label}
              </>
            );
            if (a.href && a.external)
              return (
                <a key={a.label} href={a.href} className={cls} target="_blank" rel="noreferrer">
                  {body}
                </a>
              );
            return a.href ? (
              <Link key={a.label} href={a.href} className={cls}>
                {body}
              </Link>
            ) : (
              <button key={a.label} type="button" className={cls} onClick={a.onClick}>
                {body}
              </button>
            );
          })}
        </div>
      ) : null}
      {footer ? <div className={styles.footer}>{footer}</div> : null}
    </section>
  );
}
