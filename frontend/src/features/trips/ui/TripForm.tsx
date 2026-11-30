"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { ApiError } from "@/shared/api/client";
import { IS_DEMO } from "@/shared/config/demo";
import { useCountries } from "@/shared/api/countries";
import { daysInclusive, todayIso } from "@/shared/lib/dates";
import { toast } from "@/shared/lib/toast";
import { CountrySelect } from "@/shared/ui/country";
import { CountryFlag } from "@/shared/ui/CountryFlag";
import { DateRangePicker } from "@/shared/ui/DateRangePicker";
import { describedBy, Field, FormAlert, inputClassName } from "@/shared/ui/form";
import { ArrowLeftIcon, CalendarIcon, InfoIcon, PinIcon, UsersIcon } from "@/shared/ui/icons";
import { Stepper } from "@/shared/ui/Stepper";
import { useQueryClient } from "@tanstack/react-query";
import { inviteAll } from "../api/companions";
import { tripKeys, useCreateTrip, useUpdateTrip, type Trip } from "../api/trips";
import { formatRange, plural, tripSteps, VISIBILITY } from "../model/format";
import {
  NOTES_MAX,
  tripFormSchema,
  type TripFormData,
  type TripFormValues,
} from "../model/tripForm";
import { CompanionsField } from "./CompanionsField";
import styles from "./trips.module.css";

const FIELD_MAP: Record<string, keyof TripFormValues> = {
  title: "title",
  destination: "destination",
  start_date: "start",
  end_date: "start",
  notes: "notes",
};

/**
 * Board Main (create trip) + TripFormErrors. With `trip` it edits that trip instead.
 * `initial` pre-fills a new trip, e.g. the destination from the visa check. A new trip also
 * takes companions (`you` is the logged-in traveller, for the "You" chip).
 */
export function TripForm({
  trip,
  initial,
  you,
}: {
  trip?: Trip;
  initial?: { destination?: string | null; start?: string | null; end?: string | null };
  you?: { name: string; email: string };
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const [companions, setCompanions] = useState<string[]>([]);
  const create = useCreateTrip();
  const update = useUpdateTrip(trip?.id ?? "");
  const countries = useCountries();
  const nameOf = (code: string) => countries.data?.find((c) => c.code === code)?.name ?? code;
  const [titleTouched, setTitleTouched] = useState(!!trip);
  const [picker, setPicker] = useState(false);
  // the dates field box: the calendar drops down from it
  const datesBox = useRef<HTMLElement | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TripFormValues, unknown, TripFormData>({
    resolver: zodResolver(tripFormSchema),
    defaultValues: {
      destination: trip?.destination ?? initial?.destination ?? "",
      start: trip?.start_date ?? initial?.start ?? null,
      end: trip?.end_date ?? initial?.end ?? null,
      title: trip?.title ?? "",
      notes: trip?.notes ?? "",
      visibility: trip?.visibility ?? "private",
      draft: false,
    },
  });
  const [destination, start, end, title, notes, visibility] = useWatch({
    control,
    name: ["destination", "start", "end", "title", "notes", "visibility"],
  });
  const shownTitle = title || (destination ? `${nameOf(destination)} trip` : "");

  const submit = (asDraft: boolean) => {
    // editing a draft without adding dates keeps it a draft instead of asking for dates
    const draft = asDraft || (!!trip && !trip.start_date && !(start && end));
    setValue("draft", draft);
    if (!titleTouched && !title && destination) setValue("title", `${nameOf(destination)} trip`);
    void handleSubmit(async (v) => {
      setFormError(null);
      const body = {
        title: v.title,
        destination: v.destination,
        start_date: v.draft ? null : v.start,
        end_date: v.draft ? null : v.end,
        notes: v.notes || null,
        visibility: v.visibility,
      };
      try {
        // a new trip stays in Drafts until the last planning step (Plan) saves it
        const saved = trip
          ? await update.mutateAsync(body)
          : await create.mutateAsync({ ...body, planning_done: false });
        let failed: string[] = [];
        if (!trip && companions.length) {
          failed = await inviteAll(saved.id, companions);
          void qc.invalidateQueries({ queryKey: tripKeys.one(saved.id) });
        }
        const sent = companions.length - failed.length;
        const done = trip ? "Trip saved" : v.draft ? "Draft saved" : "Trip created";
        const invites = failed.length
          ? ` · We couldn't invite ${failed.join(", ")}. Try again from Share.`
          : sent && IS_DEMO
            ? " · This demo sends no email: copy their invite links from Share."
            : sent
              ? ` · ${sent === 1 ? "Invite" : `${sent} invites`} sent`
              : "";
        toast(done + invites, { afterNavigation: true });
        // a new dated trip goes on to step 2; drafts and edits go back to the trip
        router.push(!trip && !v.draft ? `/trips/${saved.id}/organize` : `/trips/${saved.id}`);
      } catch (error) {
        if (!(error instanceof ApiError)) return setFormError("Something went wrong. Try again.");
        const fields = Object.entries(error.fieldErrors);
        fields.forEach(([field, message], i) => {
          const target = FIELD_MAP[field];
          if (target) setError(target, { message }, { shouldFocus: i === 0 });
        });
        if (!fields.length) setFormError(error.message);
      }
    })();
  };

  const busy = isSubmitting || create.isPending || update.isPending;
  const errorCount = Object.keys(errors).length;

  return (
    <div className={styles.page}>
      <div className={styles.headRow}>
        <div className={styles.headLeft}>
          <Link href={trip ? `/trips/${trip.id}` : "/trips"} className={styles.back}>
            <ArrowLeftIcon size={14} /> Back
          </Link>
          <div className={styles.headText} data-step-content>
            <h1 className={styles.h1}>{trip ? "Edit trip" : "Create your trip"}</h1>
            <p className={styles.lead}>
              {trip
                ? "Change the destination, dates, name or who can see it."
                : "Add a destination, travel dates and companions. We'll check the visa rules for your passport."}
            </p>
          </div>
        </div>
        <Stepper steps={tripSteps(trip?.id)} current={0} label="Trip steps" />
      </div>

      <div className={styles.formLayout} data-step-content>
        <form
          noValidate
          className={`${styles.card} ${styles.form}`}
          aria-label={trip ? "Edit trip" : "Create trip"}
          onSubmit={(e) => {
            e.preventDefault();
            submit(false);
          }}
        >
          {formError ? <FormAlert>{formError}</FormAlert> : null}
          {errorCount > 1 ? (
            <FormAlert>{`Fix ${errorCount} things below to continue.`}</FormAlert>
          ) : null}

          <Field id="trip-destination" label="Destination *" error={errors.destination?.message}>
            <Controller
              control={control}
              name="destination"
              render={({ field: f }) => (
                <CountrySelect
                  id="trip-destination"
                  ref={f.ref}
                  value={f.value || null}
                  onChange={(code) => f.onChange(code ?? "")}
                  onBlur={f.onBlur}
                  icon={<PinIcon size={15} />}
                  placeholder="Where are you going?"
                  pickerTitle="Where are you going?"
                  invalid={!!errors.destination}
                  describedBy={describedBy("trip-destination", errors.destination?.message)}
                />
              )}
            />
          </Field>

          <Field
            id="trip-dates"
            label="Travel dates *"
            error={errors.start?.message}
            hint="No dates yet? Save it as a draft and add them later."
            trailing={
              start ? (
                <button
                  type="button"
                  className={styles.clear}
                  aria-label="Clear travel dates"
                  onClick={() => {
                    setValue("start", null);
                    setValue("end", null);
                  }}
                >
                  ×
                </button>
              ) : null
            }
          >
            <button
              id="trip-dates"
              type="button"
              className={styles.dateButton}
              aria-haspopup="dialog"
              aria-expanded={picker}
              aria-describedby={describedBy("trip-dates", errors.start?.message, true)}
              ref={(el) => {
                datesBox.current = el?.parentElement ?? null;
              }}
              onClick={() => setPicker((o) => !o)}
            >
              <CalendarIcon size={15} />
              {start && end ? (
                <span>
                  {formatRange(start, end)} · {plural(daysInclusive(start, end), "day")}
                </span>
              ) : (
                <span className={styles.placeholder}>Choose your dates</span>
              )}
            </button>
          </Field>
          <DateRangePicker
            open={picker}
            onClose={(returnFocus) => {
              setPicker(false);
              if (returnFocus) document.getElementById("trip-dates")?.focus();
            }}
            anchors={[datesBox]}
            title="Travel dates"
            value={start && end ? { start, end } : null}
            minDate={trip?.start_date && trip.start_date < todayIso() ? trip.start_date : undefined}
            onApply={(r) => {
              setValue("start", r?.start ?? null, { shouldValidate: !!errors.start });
              setValue("end", r?.end ?? null);
              setPicker(false);
            }}
          />

          {!trip ? (
            <CompanionsField
              you={you?.name}
              ownEmail={you?.email}
              value={companions}
              onChange={setCompanions}
            />
          ) : null}

          <Field id="trip-title" label="Trip name" error={errors.title?.message}>
            <input
              id="trip-title"
              className={inputClassName}
              placeholder={destination ? `${nameOf(destination)} trip` : "E.g. Spring in Japan"}
              aria-invalid={!!errors.title}
              aria-describedby={describedBy("trip-title", errors.title?.message)}
              {...register("title", { onChange: () => setTitleTouched(true) })}
            />
          </Field>

          <fieldset className={styles.fieldset}>
            <legend className={styles.label} style={{ marginBottom: 8 }}>
              Who can see this trip
            </legend>
            <div className={styles.choices}>
              {(["private", "followers", "public"] as const).map((v) => (
                <label key={v} className={styles.choice}>
                  <input type="radio" value={v} {...register("visibility")} />
                  <strong>{VISIBILITY[v].label}</strong>
                  <span>{VISIBILITY[v].hint}</span>
                </label>
              ))}
            </div>
            <span className={styles.muted}>
              Your passport, visas and documents are never shown, whoever can see the trip.
            </span>
          </fieldset>

          <div className={styles.fieldset}>
            <label htmlFor="trip-notes" className={styles.label}>
              Notes (optional)
            </label>
            <textarea
              id="trip-notes"
              className={styles.textarea}
              placeholder="E.g. a relaxing spring trip, places to visit, special events…"
              aria-invalid={!!errors.notes}
              aria-describedby="trip-notes-count"
              {...register("notes")}
            />
            <span id="trip-notes-count" className={styles.counter} aria-live="polite">
              {errors.notes?.message ?? `${(notes ?? "").length}/${NOTES_MAX}`}
            </span>
          </div>

          <div className={styles.formActions}>
            {!trip || !trip.start_date ? (
              <button
                type="button"
                className={styles.secondary}
                disabled={busy}
                onClick={() => submit(true)}
              >
                Save as draft
              </button>
            ) : null}
            <button type="submit" className={styles.primary} disabled={busy}>
              {busy ? "Saving…" : trip ? "Save changes" : "Save and continue"}
            </button>
          </div>
        </form>

        <aside className={`${styles.card} ${styles.summary}`} aria-label="Trip summary">
          <div className={styles.summaryCover} aria-hidden="true">
            {destination ? (
              <CountryFlag code={destination} width={72} />
            ) : (
              <PinIcon size={28} style={{ color: "var(--accent)" }} />
            )}
          </div>
          <div className={styles.summaryBody}>
            <h2 className={styles.summaryTitle}>{shownTitle || "Your trip"}</h2>
            <span className={styles.metaLine}>
              <PinIcon size={14} /> {destination ? nameOf(destination) : "No destination yet"}
            </span>
            <span className={styles.metaLine}>
              <CalendarIcon size={14} />
              {start && end ? formatRange(start, end) : "No dates yet"}
            </span>
            <span className={styles.metaLine}>
              <UsersIcon size={14} />{" "}
              {companions.length ? plural(companions.length + 1, "traveller") : "Just you"} ·{" "}
              {VISIBILITY[visibility ?? "private"].label}
            </span>
            <p className={styles.note}>
              <InfoIcon size={14} />
              You can always edit these details later.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
