"use client";

import { forwardRef, useId, useRef, useState, type ReactNode } from "react";
import { useCountries } from "@/shared/api/countries";
import { CountryFlag } from "../CountryFlag";
import { CountryPicker, type CountryPickerProps } from "./CountryPicker";
import styles from "./country.module.css";

interface CountrySelectProps extends Pick<
  CountryPickerProps,
  "popular" | "popularLabel" | "badge" | "clearable"
> {
  id: string;
  value: string | null | undefined;
  onChange: (code: string | null) => void;
  onBlur?: () => void;
  placeholder?: string;
  /** Accessible name of the dropdown list, e.g. "Your passport". */
  pickerTitle: string;
  pickerSubtitle?: ReactNode;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
  /** Icon shown before the placeholder when nothing is chosen. */
  icon?: ReactNode;
}

/**
 * A field that looks like an input and drops down the country list under it. Put it inside
 * <Field> for the label and error message; it fills the field's box.
 */
export const CountrySelect = forwardRef<HTMLButtonElement, CountrySelectProps>(
  function CountrySelect(
    {
      id,
      value,
      onChange,
      onBlur,
      placeholder = "Choose a country",
      pickerTitle,
      pickerSubtitle,
      invalid,
      describedBy,
      disabled,
      icon,
      ...picker
    },
    ref,
  ) {
    const [open, setOpen] = useState(false);
    const countries = useCountries();
    const name = countries.data?.find((c) => c.code === value)?.name;
    const buttonRef = useRef<HTMLButtonElement | null>(null);
    // the field's box (label row excluded): the list drops down from its edges
    const boxRef = useRef<HTMLElement | null>(null);
    const listId = useId();

    function close(returnFocus: boolean) {
      setOpen(false);
      onBlur?.();
      if (returnFocus) buttonRef.current?.focus();
    }

    return (
      <>
        <button
          ref={(el) => {
            buttonRef.current = el;
            boxRef.current = el?.parentElement ?? null;
            if (typeof ref === "function") ref(el);
            else if (ref) ref.current = el;
          }}
          id={id}
          type="button"
          className={styles.field}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          data-invalid={invalid || undefined}
          aria-describedby={describedBy}
          disabled={disabled}
          onClick={() => (open ? close(false) : setOpen(true))}
        >
          {value ? <CountryFlag code={value} width={20} /> : icon}
          <span className={value ? styles.value : styles.placeholder}>
            {value ? (name ?? value) : placeholder}
          </span>
          <svg
            aria-hidden="true"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--text-muted)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              flexShrink: 0,
              transition: "transform 150ms ease",
              transform: open ? "rotate(180deg)" : undefined,
            }}
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
        <CountryPicker
          {...picker}
          open={open}
          id={listId}
          anchor={boxRef}
          selected={value ?? null}
          title={pickerTitle}
          subtitle={pickerSubtitle}
          onClose={close}
          onSelect={(code) => {
            onChange(code);
            close(true);
          }}
        />
      </>
    );
  },
);
