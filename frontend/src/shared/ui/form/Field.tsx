import type { ReactNode } from "react";
import styles from "./form.module.css";

export const errorId = (id: string) => `${id}-error`;
export const hintId = (id: string) => `${id}-hint`;

/** Red warning line under a field. */
export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <div id={id} className={styles.error}>
      <svg
        aria-hidden="true"
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ flexShrink: 0 }}
      >
        <path d="M12 3 2 20h20z" />
        <path d="M12 10v4M12 17h.01" />
      </svg>
      <span>{children}</span>
    </div>
  );
}

interface FieldProps {
  id: string;
  label: ReactNode;
  /** Shown at the right of the label, e.g. "Forgot password?". */
  labelAside?: ReactNode;
  icon?: ReactNode;
  /** Controls after the input inside the box, e.g. a show-password button. */
  trailing?: ReactNode;
  error?: string;
  hint?: ReactNode;
  /** Shown under the box regardless of errors, e.g. a strength meter. */
  below?: ReactNode;
  /** Label sits inside a taller box, above the value (search bars). */
  inset?: boolean;
  /** The input element itself (must use the same `id`). */
  children: ReactNode;
}

/**
 * Label + input box + error or hint, as in the auth boards.
 * The input should set aria-invalid and aria-describedby={describedBy(id, error, hint)}.
 */
export function Field({
  id,
  label,
  labelAside,
  icon,
  trailing,
  error,
  hint,
  below,
  inset,
  children,
}: FieldProps) {
  return (
    <div className={styles.field} data-inset={inset || undefined}>
      <div className={styles.labelRow}>
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
        {labelAside}
      </div>
      <div className={styles.box} data-invalid={error ? "true" : undefined}>
        {icon ? <span className={styles.icon}>{icon}</span> : null}
        {children}
        {trailing}
      </div>
      {error ? <FieldError id={errorId(id)}>{error}</FieldError> : null}
      {below}
      {!error && hint ? (
        <div id={hintId(id)} className={styles.hint}>
          {hint}
        </div>
      ) : null}
    </div>
  );
}

/** aria-describedby value for an input rendered inside <Field>. */
export function describedBy(id: string, error?: string, hint?: unknown) {
  if (error) return errorId(id);
  return hint ? hintId(id) : undefined;
}

export const inputClassName = styles.input;
