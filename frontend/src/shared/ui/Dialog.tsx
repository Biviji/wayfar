"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import styles from "./dialog.module.css";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: ReactNode;
  icon?: ReactNode;
  /** "danger": the icon in red, for dialogs that delete something for good. */
  tone?: "danger";
  /** Buttons row at the bottom. */
  footer?: ReactNode;
  width?: number;
  children: ReactNode;
}

/**
 * Modal dialog (boards CountryPicker, DatePicker). Built on <dialog>.showModal(), so focus
 * stays inside, Esc closes it, and the rest of the page is inert while it is open.
 * Mark the element that should get focus on open with `data-autofocus`.
 */
export function Dialog({
  open,
  onClose,
  title,
  subtitle,
  icon,
  tone,
  footer,
  width = 520,
  children,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      // showModal() focuses the first button (the close ×); move focus to the field the
      // dialog marks with data-autofocus, e.g. the search box.
      el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      style={{ width: `min(${width}px, calc(100vw - 32px))` }}
      aria-labelledby={titleId}
      onCancel={(e) => {
        // a file input inside fires its own (bubbling) "cancel" when its picker closes;
        // only the dialog's own cancel (Esc) closes it
        if (e.target !== e.currentTarget) return;
        e.preventDefault(); // we decide when to close (keeps React state in charge)
        // a dialog opened from another one: Esc closes only this one (React would pass the
        // event on to the dialog it was opened from)
        e.stopPropagation();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose(); // click on the backdrop
      }}
    >
      {open ? (
        <div className={styles.body}>
          <div className={styles.header}>
            {icon ? (
              <span className={styles.icon} data-tone={tone} aria-hidden="true">
                {icon}
              </span>
            ) : null}
            <div style={{ flexGrow: 1, minWidth: 0 }}>
              <h2 id={titleId} className={styles.title}>
                {title}
              </h2>
              {subtitle ? <div className={styles.subtitle}>{subtitle}</div> : null}
            </div>
            <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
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
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          {children}
          {footer ? <div className={styles.footer}>{footer}</div> : null}
        </div>
      ) : null}
    </dialog>
  );
}
