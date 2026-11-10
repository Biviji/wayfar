"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { daysInclusive, formatDayLong, formatDayShort } from "@/shared/lib/dates";
import { CountrySelect } from "@/shared/ui/country";
import { DateRangePicker } from "@/shared/ui/DateRangePicker";
import { describedBy, Field, SubmitButton } from "@/shared/ui/form";
import { useDestinations } from "../api/visa";
import { visaSearchSchema, type VisaSearch } from "../model/search";
import { formatStay, POPULAR_DESTINATIONS, statusPill, TONE_COLORS } from "../model/status";
import { ArrowRightIcon, CalendarIcon, PassportIcon, SearchIcon, SwapIcon } from "./icons";
import styles from "./visa.module.css";

export interface VisaSearchValues {
  passport: string;
  destination: string;
  depart: string | null;
  returnDate: string | null;
  days: number | null;
}

export type VisaSearchFormApi = UseFormReturn<VisaSearchValues, unknown, VisaSearch>;

export function useVisaSearchForm(defaults: {
  passport?: string | null;
  destination?: string | null;
  depart?: string | null;
  returnDate?: string | null;
  days?: number | null;
}): VisaSearchFormApi {
  return useForm<VisaSearchValues, unknown, VisaSearch>({
    resolver: zodResolver(visaSearchSchema),
    defaultValues: {
      passport: defaults.passport ?? "",
      destination: defaults.destination ?? "",
      depart: defaults.depart ?? null,
      returnDate: defaults.returnDate ?? null,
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
   * compact: result pages ("Destination", "Check").
   * passport: only the passport ("Check by destination" tab).
   */
  variant?: "home" | "compact" | "passport";
  onPassportChange?: (code: string | null) => void;
}

/**
 * Search bar of the VisaCheck boards, laid out like a flight search:
 * passport ⇄ destination | departure | return | Check.
 * The dates set the length of stay the visa rule is checked against.
 */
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

  // choosing a country applies the search right away once both countries are set
  // (on the result page dates apply too); the button stays for keyboard users and errors
  const apply = () => {
    const { passport: p, destination: d } = getValues();
    if (p && d) void handleSubmit(onSubmit)();
  };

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
      <div className={styles.segment} data-area="pass">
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
                  if (code && compact) apply();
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

      {variant === "passport" ? null : (
        <>
          {home ? (
            <div className={styles.swapSlot}>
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
            </div>
          ) : null}

          <div className={styles.segment} data-area="dest">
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
                    onChange={(code) => {
                      f.onChange(code ?? "");
                      if (code) apply();
                    }}
                    onBlur={f.onBlur}
                    icon={<SearchIcon size={15} />}
                    placeholder={compact ? "Search a country" : "Search a country or destination"}
                    pickerTitle="Where are you going?"
                    pickerSubtitle={
                      passport
                        ? "Visa status for your passport is shown next to each country"
                        : null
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

          <TravelDates
            form={form}
            maxStay={byCode.get(destination)?.max_stay_days ?? null}
            onApply={compact ? apply : undefined}
          />

          <SubmitButton className={styles.checkButton}>
            {home ? (
              <>
                Check requirements <ArrowRightIcon size={16} />
              </>
            ) : (
              "Check"
            )}
          </SubmitButton>
        </>
      )}
    </form>
  );
}

/** Departure and Return: two fields that open one range calendar. */
function TravelDates({
  form,
  maxStay,
  onApply,
}: {
  form: VisaSearchFormApi;
  maxStay: number | null;
  /** Called after the calendar's Apply (result pages re-run the search). */
  onApply?: () => void;
}) {
  const { control, setValue, formState } = form;
  const depart = useWatch({ control, name: "depart" });
  const returnDate = useWatch({ control, name: "returnDate" });
  const [open, setOpen] = useState(false);
  const error = formState.errors.returnDate?.message;

  const set = (start: string | null, end: string | null) => {
    setValue("depart", start, { shouldDirty: true });
    setValue("returnDate", end, { shouldDirty: true, shouldValidate: formState.isSubmitted });
    setValue("days", start && end ? daysInclusive(start, end) : null);
  };

  return (
    <>
      <div className={styles.segment} data-area="dep">
        <Field
          id="vc-depart"
          label="Departure"
          trailing={
            depart ? (
              <ClearButton label="Clear travel dates" onClick={() => set(null, null)} />
            ) : null
          }
        >
          <DateButton
            id="vc-depart"
            value={depart}
            placeholder="Add date"
            onOpen={() => setOpen(true)}
          />
        </Field>
      </div>
      <div className={styles.segment} data-area="ret">
        <Field
          id="vc-return"
          label="Return"
          error={error}
          trailing={
            returnDate ? (
              <ClearButton label="Clear return date" onClick={() => set(depart, null)} />
            ) : null
          }
        >
          <DateButton
            id="vc-return"
            value={returnDate}
            placeholder={depart ? "One way" : "Add date"}
            describedBy={describedBy("vc-return", error)}
            onOpen={() => setOpen(true)}
          />
        </Field>
      </div>
      <DateRangePicker
        open={open}
        onClose={() => setOpen(false)}
        title="Travel dates"
        subtitle="Pick your departure and return days"
        value={depart && returnDate ? { start: depart, end: returnDate } : null}
        note={(r) => {
          if (!maxStay) return null;
          const n = daysInclusive(r.start, r.end);
          return n <= maxStay
            ? `Fits within the ${formatStay(maxStay)} limit.`
            : `Longer than the ${formatStay(maxStay)} limit.`;
        }}
        onApply={(r) => {
          set(r?.start ?? null, r?.end ?? null);
          setOpen(false);
          onApply?.();
        }}
      />
    </>
  );
}

function DateButton({
  id,
  value,
  placeholder,
  describedBy: described,
  onOpen,
}: {
  id: string;
  value: string | null;
  placeholder: string;
  describedBy?: string;
  onOpen: () => void;
}) {
  return (
    <button
      id={id}
      type="button"
      className={styles.fieldButton}
      aria-haspopup="dialog"
      aria-describedby={described}
      onClick={onOpen}
    >
      <CalendarIcon size={15} />
      {value ? (
        <span className={styles.fieldValue}>
          <span aria-hidden="true">{formatDayShort(value)}</span>
          <span className="sr-only">{formatDayLong(value)}</span>
        </span>
      ) : (
        <span className={styles.fieldPlaceholder}>{placeholder}</span>
      )}
    </button>
  );
}

function ClearButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={styles.stayClear} aria-label={label} onClick={onClick}>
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
  );
}
