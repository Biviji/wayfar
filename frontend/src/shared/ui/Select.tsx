"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Dropdown } from "./Dropdown";
import { CheckIcon } from "./icons";
import styles from "./picker.module.css";

export interface SelectOption {
  value: string;
  label: string;
  /** Quiet text at the right, e.g. "Day 2". */
  hint?: string;
}

interface SelectProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  options: SelectOption[];
  placeholder?: string;
  /** Accessible name of the list. */
  label: string;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
}

/**
 * A field that looks like an input and drops down a Wayfar list (replaces the browser's own
 * <select> popup). Put it inside <Field>; it fills the field's box.
 */
export const Select = forwardRef<HTMLButtonElement, SelectProps>(function Select(
  {
    id,
    value,
    onChange,
    onBlur,
    options,
    placeholder = "Choose…",
    label,
    invalid,
    describedBy,
    disabled,
  },
  ref,
) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement | null>(null);
  const box = useRef<HTMLElement | null>(null);
  // stable, so the box is already set when the dropdown places itself
  const setBox = useCallback((el: HTMLDivElement | null) => {
    box.current = el?.parentElement ?? null;
  }, []);
  const listId = useId();
  const current = options.find((o) => o.value === value);

  function close(returnFocus: boolean) {
    setOpen(false);
    onBlur?.();
    if (returnFocus) button.current?.focus();
  }

  return (
    <div className={styles.wrap} ref={setBox}>
      <button
        ref={(el) => {
          button.current = el;
          if (typeof ref === "function") ref(el);
          else if (ref) ref.current = el;
        }}
        id={id}
        type="button"
        className={styles.field}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-describedby={describedBy}
        data-invalid={invalid || undefined}
        onClick={() => (open ? close(false) : setOpen(true))}
        onKeyDown={(e) => {
          if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className={current ? styles.value : styles.placeholder}>
          {current ? current.label : placeholder}
        </span>
        <Chevron open={open} />
      </button>
      <Dropdown open={open} onClose={close} anchors={[box]} label={label} maxHeight={300}>
        <List
          id={listId}
          label={label}
          options={options}
          value={value}
          onPick={(v) => {
            onChange(v);
            close(true);
          }}
        />
      </Dropdown>
    </div>
  );
});

function List({
  id,
  label,
  options,
  value,
  onPick,
}: {
  id: string;
  label: string;
  options: SelectOption[];
  value: string;
  onPick: (v: string) => void;
}) {
  const list = useRef<HTMLDivElement>(null);

  // show and focus the chosen option, scrolling only the list
  useEffect(() => {
    const el = list.current;
    const chosen =
      el?.querySelector<HTMLElement>('[aria-selected="true"]') ??
      el?.querySelector<HTMLElement>("[role=option]");
    if (!el || !chosen) return;
    el.scrollTop = chosen.offsetTop - el.clientHeight / 2 + chosen.offsetHeight / 2;
    chosen.focus({ preventScroll: true });
  }, []);

  function onKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const items = list.current?.querySelectorAll<HTMLElement>("[role=option]");
    if (!items) return;
    const go = (j: number) => {
      items[j]?.focus({ preventScroll: true });
      items[j]?.scrollIntoView({ block: "nearest" });
    };
    if (e.key === "ArrowDown") go(Math.min(i + 1, items.length - 1));
    else if (e.key === "ArrowUp") go(Math.max(i - 1, 0));
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(items.length - 1);
    else if (e.key.length === 1 && /\S/.test(e.key)) {
      // type-ahead: the next option starting with the letter
      const k = e.key.toLowerCase();
      const order = [...options.slice(i + 1), ...options.slice(0, i + 1)];
      const hit = order.find((o) => o.label.toLowerCase().startsWith(k));
      if (hit) go(options.indexOf(hit));
    } else return;
    e.preventDefault();
  }

  return (
    <div ref={list} id={id} role="listbox" aria-label={label} className={styles.list}>
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="option"
          aria-selected={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          className={styles.option}
          onClick={() => onPick(o.value)}
          onKeyDown={(e) => onKey(e, i)}
        >
          <span className={styles.optionLabel}>{o.label}</span>
          {o.hint ? <span className={styles.optionHint}>{o.hint}</span> : null}
          {o.value === value ? <CheckIcon size={14} /> : null}
        </button>
      ))}
    </div>
  );
}

const Chevron = ({ open }: { open: boolean }) => (
  <svg
    aria-hidden="true"
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={styles.chevron}
    data-open={open || undefined}
  >
    <path d="m6 9 6 6 6-6" />
  </svg>
);
