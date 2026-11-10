"use client";

import { forwardRef, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import styles from "./form.module.css";

const EyeIcon = ({ off }: { off: boolean }) => (
  <svg
    aria-hidden="true"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
    {off ? <path d="M4 4l16 16" /> : null}
  </svg>
);

type PasswordInputProps = Omit<ComponentProps<"input">, "type"> & {
  /** Rendered after the input, before the show/hide button. */
  status?: ReactNode;
};

/** Password input with a show/hide toggle. Use inside <Field> (pass it as children). */
export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput({ className, status, ...props }, ref) {
    const [visible, setVisible] = useState(false);
    return (
      <>
        <input
          ref={ref}
          type={visible ? "text" : "password"}
          className={cn(styles.input, className)}
          {...props}
        />
        {status}
        <button
          type="button"
          className={styles.iconButton}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        >
          <EyeIcon off={visible} />
        </button>
      </>
    );
  },
);

type CheckboxProps = Omit<ComponentProps<"input">, "type"> & { children: ReactNode };

/** Checkbox drawn like the boards, backed by a real <input type="checkbox">. */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { children, className, id, ...props },
  ref,
) {
  return (
    <label htmlFor={id} className={cn(styles.check, className)} style={{ position: "relative" }}>
      <input ref={ref} id={id} type="checkbox" className={styles.checkInput} {...props} />
      <span className={styles.checkBox} aria-hidden="true">
        <svg
          width="10"
          height="10"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m5 12 5 5 9-10" />
        </svg>
      </span>
      <span>{children}</span>
    </label>
  );
});

/** Red alert box at the top of a form. Focus it after a failed submit so screen readers announce it. */
export const FormAlert = forwardRef<HTMLDivElement, { children: ReactNode }>(function FormAlert(
  { children },
  ref,
) {
  return (
    <div ref={ref} role="alert" tabIndex={-1} className={styles.alert}>
      <svg
        aria-hidden="true"
        width="14"
        height="14"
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
});

interface SubmitButtonProps extends ComponentProps<"button"> {
  loading?: boolean;
}

/** Primary pill button. While loading it shows a spinner and "Please wait…" and keeps its width. */
export function SubmitButton({
  loading,
  children,
  className,
  onClick,
  type = "submit",
  ...props
}: SubmitButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={cn(styles.submit, className)}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      // stay focusable while busy (no `disabled`), but ignore extra clicks
      onClick={loading ? (e) => e.preventDefault() : onClick}
    >
      {loading ? (
        <>
          <span className={styles.spinner} aria-hidden="true" />
          <span>Please wait…</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function SecondaryButton({
  className,
  type = "button",
  ...props
}: ComponentProps<"button">) {
  return <button type={type} className={cn(styles.secondary, className)} {...props} />;
}
