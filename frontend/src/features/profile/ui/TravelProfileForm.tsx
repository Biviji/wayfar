"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch, type FieldPath } from "react-hook-form";
import { ApiError } from "@/shared/api/client";
import { CountrySelect } from "@/shared/ui/country";
import { DateSelect } from "@/shared/ui/DateSelect";
import {
  describedBy,
  Field,
  FormAlert,
  inputClassName,
  SecondaryButton,
  SubmitButton,
} from "@/shared/ui/form";
import { CardHeading, FormCard, NoteBox, StepIndicator } from "@/shared/ui/FormCard";
import { useCurrencies, useSaveTravelProfile, type TravelProfile } from "../api/profile";
import {
  MAX_CITIZENSHIPS,
  toApi,
  todayIso,
  travelProfileSchema,
  type TravelProfileValues,
} from "../model/validation";

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;
const PassportIcon = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" {...stroke}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <circle cx="9" cy="11" r="2" />
    <path d="M6 16a3 3 0 0 1 6 0M15 10h3M15 14h3" />
  </svg>
);
const CalendarIcon = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" {...stroke}>
    <rect x="3.5" y="5" width="17" height="15" rx="2" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </svg>
);
const HomeIcon = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" {...stroke}>
    <path d="M3 11 12 4l9 7" />
    <path d="M5 10v10h14V10" />
  </svg>
);
const PlaneIcon = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" {...stroke}>
    <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
  </svg>
);
const Chevron = () => (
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
    style={{ flexShrink: 0, pointerEvents: "none" }}
  >
    <path d="m6 9 6 6 6-6" />
  </svg>
);

/** API field → form field, so server errors land on the right input. */
const SERVER_FIELDS: Record<string, FieldPath<TravelProfileValues>> = {
  citizenships: "citizenships.0.code",
  passport_expiry: "passportExpiry",
  date_of_birth: "dateOfBirth",
  residence: "residence",
  home_airport: "homeAirport",
  currency: "currency",
};

interface Props {
  onSaved: (profile: TravelProfile) => void;
  /** Sign-up only: back to the previous step. */
  onBack?: () => void;
  /** Settings: start from the saved documents. */
  initial?: TravelProfile | null;
  variant?: "onboarding" | "settings";
}

/** Step 3 of 3: citizenship and passport expiry are required; the rest is optional. */
export function TravelProfileForm({ onSaved, onBack, initial, variant = "onboarding" }: Props) {
  const settings = variant === "settings";
  const currencies = useCurrencies();
  const save = useSaveTravelProfile();
  const today = todayIso();
  const schema = useMemo(() => travelProfileSchema(today), [today]);
  const [serverAlert, setServerAlert] = useState<string | null>(null);

  const { register, handleSubmit, setError, control, formState } = useForm<TravelProfileValues>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: initial
      ? {
          citizenships: initial.citizenships.map((code) => ({ code })),
          passportExpiry: initial.passport_expiry,
          dateOfBirth: initial.date_of_birth ?? "",
          residence: initial.residence ?? "",
          homeAirport: initial.home_airport ?? "",
          currency: initial.currency ?? "",
        }
      : {
          citizenships: [{ code: "" }],
          passportExpiry: "",
          dateOfBirth: "",
          residence: "",
          homeAirport: "",
          currency: "",
        },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "citizenships" });
  const currencyValue = useWatch({ control, name: "currency" });
  const { errors } = formState;

  const onSubmit = handleSubmit(async (values) => {
    setServerAlert(null);
    try {
      onSaved(await save.mutateAsync(toApi(values)));
    } catch (error) {
      if (!(error instanceof ApiError)) {
        setServerAlert("Something went wrong. Try again.");
        return;
      }
      const entries = Object.entries(error.fieldErrors);
      entries.forEach(([field, message], i) => {
        const name = SERVER_FIELDS[field];
        if (name) setError(name, { type: "server", message }, { shouldFocus: i === 0 });
      });
      if (!entries.length) setServerAlert(error.message);
    }
  });

  const errorCount =
    Object.keys(errors).filter((k) => k !== "citizenships").length +
    (errors.citizenships
      ? Array.isArray(errors.citizenships)
        ? errors.citizenships.filter(Boolean).length
        : 1
      : 0);
  const alert =
    serverAlert ??
    (formState.submitCount > 0 && errorCount > 0
      ? `Fix ${errorCount} thing${errorCount === 1 ? "" : "s"} below to continue.`
      : null);
  const listsFailed = currencies.isError;

  const emptyColor = (value: string) => ({ color: value ? "var(--ink)" : "var(--text-faint)" });

  return (
    <FormCard
      maxWidth={settings ? 720 : 480}
      gap={22}
      padding={settings ? "24px" : "30px 28px"}
      onSubmit={onSubmit}
      aria-labelledby="pf-title"
    >
      <CardHeading
        tight
        step={settings ? undefined : <StepIndicator step={3} total={3} label="Travel profile" />}
        title={
          <span id="pf-title">
            {settings ? "Travel documents" : "Tell us about your travel documents"}
          </span>
        }
        alert={
          alert ? (
            <FormAlert>{alert}</FormAlert>
          ) : listsFailed ? (
            <FormAlert>
              We couldn&apos;t load the currency list. Check your connection and reload the page.
            </FormAlert>
          ) : null
        }
      >
        We use this to check visas, passport validity and entry rules for every trip.
      </CardHeading>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {/* citizenships */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {fields.map((field, i) => {
            const id = `pf-citizenship-${i}`;
            const error = errors.citizenships?.[i]?.code?.message;
            return (
              <Field
                key={field.id}
                id={id}
                label={i === 0 ? "Citizenship (passport country) *" : `Other citizenship ${i}`}
                labelAside={
                  i > 0 ? (
                    <button
                      type="button"
                      onClick={() => remove(i)}
                      aria-label={`Remove other citizenship ${i}`}
                      style={{
                        border: 0,
                        padding: 0,
                        background: "none",
                        font: "500 12px var(--font-inter), Inter, sans-serif",
                        color: "var(--text)",
                        cursor: "pointer",
                      }}
                    >
                      Remove
                    </button>
                  ) : null
                }
                error={error}
              >
                <Controller
                  control={control}
                  name={`citizenships.${i}.code`}
                  render={({ field: f }) => (
                    <CountrySelect
                      id={id}
                      ref={f.ref}
                      value={f.value || null}
                      onChange={(code) => f.onChange(code ?? "")}
                      onBlur={f.onBlur}
                      icon={<PassportIcon />}
                      placeholder="Choose a country"
                      pickerTitle={i === 0 ? "Your passport country" : "Another citizenship"}
                      pickerSubtitle="The country that issued the passport you travel with"
                      invalid={!!error}
                      describedBy={describedBy(id, error)}
                    />
                  )}
                />
              </Field>
            );
          })}
          {fields.length < MAX_CITIZENSHIPS ? (
            <button
              type="button"
              onClick={() =>
                append({ code: "" }, { focusName: `citizenships.${fields.length}.code` })
              }
              style={{
                alignSelf: "flex-start",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                border: 0,
                padding: 0,
                background: "none",
                font: "500 12px var(--font-inter), Inter, sans-serif",
                color: "var(--accent)",
                cursor: "pointer",
              }}
            >
              <svg
                aria-hidden="true"
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
              <span>Add another citizenship</span>
            </button>
          ) : null}
        </div>

        {/* dates */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: 12,
          }}
        >
          <Field
            id="pf-expiry"
            label="Passport expiry date *"
            icon={<CalendarIcon />}
            error={errors.passportExpiry?.message}
          >
            <Controller
              control={control}
              name="passportExpiry"
              render={({ field: f }) => (
                <DateSelect
                  id="pf-expiry"
                  ref={f.ref}
                  value={f.value ?? ""}
                  onChange={f.onChange}
                  onBlur={f.onBlur}
                  min={today}
                  placeholder="Choose a date"
                  invalid={!!errors.passportExpiry}
                  describedBy={
                    describedBy("pf-expiry", errors.passportExpiry?.message) ?? "pf-expiry-note"
                  }
                />
              )}
            />
          </Field>
          <Field
            id="pf-dob"
            label="Date of birth"
            icon={<CalendarIcon />}
            error={errors.dateOfBirth?.message}
          >
            <Controller
              control={control}
              name="dateOfBirth"
              render={({ field: f }) => (
                <DateSelect
                  id="pf-dob"
                  ref={f.ref}
                  value={f.value ?? ""}
                  onChange={f.onChange}
                  onBlur={f.onBlur}
                  min="1900-01-01"
                  max={today}
                  openTo={`${Number(today.slice(0, 4)) - 30}-01-01`}
                  placeholder="Choose a date"
                  invalid={!!errors.dateOfBirth}
                  describedBy={describedBy("pf-dob", errors.dateOfBirth?.message)}
                />
              )}
            />
          </Field>
        </div>
        <div
          id="pf-expiry-note"
          style={{
            display: "flex",
            gap: 8,
            alignItems: "flex-start",
            marginTop: -6,
            fontSize: 12,
            lineHeight: 1.45,
            color: "var(--accent-strong)",
          }}
        >
          <svg
            aria-hidden="true"
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            style={{ flexShrink: 0, marginTop: 1 }}
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5M12 8h.01" />
          </svg>
          <span>We&apos;ll warn you if your passport expires less than 6 months after a trip.</span>
        </div>

        {/* residence */}
        <Field
          id="pf-residence"
          label="Country of residence"
          error={errors.residence?.message}
          hint="Some countries relax rules for residence permit holders."
        >
          <Controller
            control={control}
            name="residence"
            render={({ field: f }) => (
              <CountrySelect
                id="pf-residence"
                ref={f.ref}
                value={f.value || null}
                onChange={(code) => f.onChange(code ?? "")}
                onBlur={f.onBlur}
                icon={<HomeIcon />}
                placeholder="Choose a country (optional)"
                pickerTitle="Country of residence"
                pickerSubtitle="Where you live now, if it's not your passport country"
                clearable
                invalid={!!errors.residence}
                describedBy={describedBy("pf-residence", errors.residence?.message, true)}
              />
            )}
          />
        </Field>

        <NoteBox
          icon={
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" {...stroke}>
              <rect x="4" y="11" width="16" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
          }
        >
          <span style={{ fontWeight: 600, color: "var(--ink)" }}>Why we ask.</span> We use your
          citizenship and passport expiry only to check visa and entry rules. We don&apos;t need
          your passport number. It is never shown to companions, and you can delete it in Settings.{" "}
          <Link href="/privacy" target="_blank" style={{ fontWeight: 600, color: "var(--text)" }}>
            Privacy policy
          </Link>
        </NoteBox>

        <div style={{ height: 1, background: "var(--divider)" }} />
        <div
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: "var(--text-muted)",
            letterSpacing: "0.04em",
            textTransform: "uppercase",
          }}
        >
          Preferences · optional
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: 12,
          }}
        >
          <Field
            id="pf-airport"
            label="Home airport"
            icon={<PlaneIcon />}
            error={errors.homeAirport?.message}
          >
            <input
              id="pf-airport"
              type="text"
              maxLength={60}
              placeholder="e.g. Kuala Lumpur (KUL)"
              className={inputClassName}
              aria-invalid={!!errors.homeAirport}
              aria-describedby={describedBy("pf-airport", errors.homeAirport?.message)}
              {...register("homeAirport")}
            />
          </Field>
          <Field
            id="pf-currency"
            label="Currency"
            trailing={<Chevron />}
            error={errors.currency?.message}
          >
            <select
              id="pf-currency"
              className={inputClassName}
              style={emptyColor(currencyValue)}
              aria-invalid={!!errors.currency}
              aria-describedby={describedBy("pf-currency", errors.currency?.message)}
              disabled={currencies.isPending}
              {...register("currency")}
            >
              <option value="">Choose a currency</option>
              {(currencies.data ?? []).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} – {c.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, justifyContent: settings ? "flex-end" : undefined }}>
        {onBack ? <SecondaryButton onClick={onBack}>Back</SecondaryButton> : null}
        <SubmitButton
          loading={save.isPending}
          style={settings ? { width: "auto", padding: "0 24px" } : { flexGrow: 1, width: "auto" }}
        >
          {settings ? "Save documents" : "Finish setup"}
        </SubmitButton>
      </div>
      {settings ? null : (
        <div style={{ textAlign: "center", fontSize: 12, color: "var(--text-muted)" }}>
          You can change these details later in Settings.
        </div>
      )}
    </FormCard>
  );
}
