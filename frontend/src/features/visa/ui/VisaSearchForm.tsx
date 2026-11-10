"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { daysInclusive } from "@/shared/lib/dates";
import { CountrySelect } from "@/shared/ui/country";
import { DateRangePicker, type DateRange } from "@/shared/ui/DateRangePicker";
import { describedBy, Field, SubmitButton } from "@/shared/ui/form";
import { useDestinations } from "../api/visa";
import { visaSearchSchema, type VisaSearch } from "../model/search";
import { formatStay, POPULAR_DESTINATIONS, statusPill, TONE_COLORS } from "../model/status";
import { ArrowRightIcon, CalendarIcon, PassportIcon, SearchIcon, SwapIcon } from "./icons";
import styles from "./visa.module.css";

export interface VisaSearchValues {
  passport: string;
  destination: string;
  days: number | null;
}

export type VisaSearchFormApi = UseFormReturn<VisaSearchValues, unknown, VisaSearch>;

export function useVisaSearchForm(defaults: {
  passport?: string | null;
  destination?: string | null;
  days?: number | null;
}): VisaSearchFormApi {
  return useForm<VisaSearchValues, unknown, VisaSearch>({
    resolver: zodResolver(visaSearchSchema),
    defaultValues: {
      passport: defaults.passport ?? "",
      destination: defaults.destination ?? "",
      days: defaults.days ?? null,
    },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
}

interface VisaSearchFormProps {
  form: VisaSearchFormApi;
  onSubmit: (values: VisaSearch) => void;
  /**
   * home: inside the visa check card (swap button, "Check requirements").
   * compact: result pages ("Destination", arrow, length of stay).
   * passport: only the passport ("Check by destination" tab).
   */
  variant?: "home" | "compact" | "passport";
  onPassportChange?: (code: string | null) => void;
}

/** Search bar of the VisaCheck boards: passport → destination (→ length of stay) → Check. */
export function VisaSearchForm({
  form,
  onSubmit,
  variant = "home",
  onPassportChange,
}: VisaSearchFormProps) {
  const compact = variant === "compact";
  const home = variant === "home";
  const {
    control,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors },
  } = form;
  const passport = useWatch({ control, name: "passport" });
  const destination = useWatch({ control, name: "destination" });
  const statuses = useDestinations(passport || null);
  const byCode = new Map(statuses.data?.map((d) => [d.code, d]));

  const badge = (code: string) => {
    const d = byCode.get(code);
    if (!d) return null;
    const pill = statusPill(d.status, d.max_stay_days);
    const tone = TONE_COLORS[pill.tone];
    return (
      <span className={styles.pillSmall} style={{ background: tone.bg, color: tone.fg }}>
        {pill.text}
      </span>
    );
  };

  return (
    <form
      noValidate
      aria-label="Visa check"
      className={styles.search}
      data-variant={variant}
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className={styles.searchField}>
        <Field
          id="vc-passport"
          label={compact ? "Your passport" : "Your passport (citizenship)"}
          error={errors.passport?.message}
        >
          <Controller
            control={control}
            name="passport"
            render={({ field: f }) => (
              <CountrySelect
                id="vc-passport"
                ref={f.ref}
                value={f.value || null}
                onChange={(code) => {
                  f.onChange(code ?? "");
                  onPassportChange?.(code);
                }}
                onBlur={f.onBlur}
                icon={<PassportIcon size={15} />}
                placeholder="Choose your passport"
                pickerTitle="Your passport"
                pickerSubtitle="The country that issued the passport you travel with"
                invalid={!!errors.passport}
                describedBy={describedBy("vc-passport", errors.passport?.message)}
              />
            )}
          />
        </Field>
      </div>

      {compact ? (
        <span className={styles.arrow} aria-hidden="true">
          <ArrowRightIcon size={16} />
        </span>
      ) : home ? (
        <button
          type="button"
          className={styles.swap}
          aria-label="Swap passport and destination"
          onClick={() => {
            const { passport: p, destination: d } = getValues();
            setValue("passport", d);
            setValue("destination", p);
            onPassportChange?.(d || null);
          }}
        >
          <SwapIcon />
        </button>
      ) : null}

      {variant === "passport" ? null : (
        <div className={compact ? styles.searchField : styles.searchFieldWide}>
          <Field
            id="vc-destination"
            label={compact ? "Destination" : "Where are you going?"}
            error={errors.destination?.message}
          >
            <Controller
              control={control}
              name="destination"
              render={({ field: f }) => (
                <CountrySelect
                  id="vc-destination"
                  ref={f.ref}
                  value={f.value || null}
                  onChange={(code) => f.onChange(code ?? "")}
                  onBlur={f.onBlur}
                  icon={<SearchIcon size={15} />}
                  placeholder={compact ? "Search a country" : "Search a country or destination"}
                  pickerTitle="Where are you going?"
                  pickerSubtitle={
                    passport ? "Visa status for your passport is shown next to each country" : null
                  }
                  popular={POPULAR_DESTINATIONS}
                  popularLabel="Popular destinations"
                  badge={passport ? badge : undefined}
                  invalid={!!errors.destination}
                  describedBy={describedBy("vc-destination", errors.destination?.message)}
                />
              )}
            />
          </Field>
        </div>
      )}

      {compact ? (
        <div className={styles.searchFieldStay}>
          <Controller
            control={control}
            name="days"
            render={({ field: f }) => (
              <StayField
                days={f.value}
                maxStay={byCode.get(destination)?.max_stay_days ?? null}
                onChange={(days) => f.onChange(days)}
                error={errors.days?.message}
              />
            )}
          />
        </div>
      ) : null}

      {variant === "passport" ? null : (
        <SubmitButton className={home ? styles.checkButtonWide : styles.checkButton}>
          {home ? (
            <>
              Check requirements <ArrowRightIcon size={16} />
            </>
          ) : (
            "Check"
          )}
        </SubmitButton>
      )}
    </form>
  );
}

function StayField({
  days,
  maxStay,
  onChange,
  error,
}: {
  days: number | null;
  maxStay: number | null;
  onChange: (days: number | null) => void;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState<DateRange | null>(null);
  const shownRange = range && days === daysInclusive(range.start, range.end) ? range : null;

  return (
    <Field
      id="vc-stay"
      label="Length of stay"
      error={error}
      trailing={
        days ? (
          <button
            type="button"
            className={styles.stayClear}
            aria-label="Clear length of stay"
            onClick={() => {
              setRange(null);
              onChange(null);
            }}
          >
            <svg
              aria-hidden="true"
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        ) : null
      }
    >
      <button
        id="vc-stay"
        type="button"
        className={styles.stayButton}
        data-has-clear={days ? "" : undefined}
        aria-haspopup="dialog"
        aria-describedby={describedBy("vc-stay", error)}
        onClick={() => setOpen(true)}
      >
        <CalendarIcon size={15} />
        <span className={days ? styles.stayValue : styles.stayPlaceholder}>
          {days ? formatStay(days) : "Any length"}
        </span>
      </button>
      <DateRangePicker
        open={open}
        onClose={() => setOpen(false)}
        title="How long will you stay?"
        subtitle="Pick your arrival and departure days"
        value={shownRange}
        note={(r) => {
          const n = daysInclusive(r.start, r.end);
          if (!maxStay) return null;
          return n <= maxStay
            ? `Fits within the ${formatStay(maxStay)} limit.`
            : `Longer than the ${formatStay(maxStay)} limit.`;
        }}
        onApply={(r) => {
          setRange(r);
          onChange(r ? daysInclusive(r.start, r.end) : null);
          setOpen(false);
        }}
      />
    </Field>
  );
}
