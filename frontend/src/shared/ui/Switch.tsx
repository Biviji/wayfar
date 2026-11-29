"use client";

import type { ReactNode } from "react";
import styles from "./switch.module.css";

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  id?: string;
  title?: string;
  className?: string;
}

/** On/off switch with its label (board AddActivity "Show on the route map"). */
export function Switch({ checked, onChange, children, id, title, className }: SwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      title={title}
      className={className ? `${styles.switch} ${className}` : styles.switch}
      onClick={() => onChange(!checked)}
    >
      <span className={styles.track} aria-hidden="true">
        <span className={styles.knob} />
      </span>
      {children}
    </button>
  );
}
