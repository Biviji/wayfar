"use client";

import { forwardRef, useState, type ReactNode } from "react";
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
  /** Dialog heading, e.g. "Choose your passport". */
  pickerTitle: string;
  pickerSubtitle?: ReactNode;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
  /** Icon shown before the placeholder when nothing is chosen. */
  icon?: ReactNode;
}

/**
 * A field that looks like an input and opens the country picker. Put it inside <Field> for
 * the label and error message; it fills the field's box.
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

    return (
      <>
        <button
          ref={ref}
          id={id}
          type="button"
          className={styles.field}
          aria-haspopup="dialog"
          data-invalid={invalid || undefined}
          aria-describedby={describedBy}
          disabled={disabled}
          onClick={() => setOpen(true)}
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
            style={{ flexShrink: 0 }}
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
        <CountryPicker
          {...picker}
          open={open}
          selected={value ?? null}
          title={pickerTitle}
          subtitle={pickerSubtitle}
          onClose={() => {
            setOpen(false);
            onBlur?.();
          }}
          onSelect={(code) => {
            onChange(code);
            setOpen(false);
            onBlur?.();
          }}
        />
      </>
    );
  },
);
