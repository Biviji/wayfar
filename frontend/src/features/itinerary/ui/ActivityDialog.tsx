"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { applyServerErrors } from "@/shared/lib/formErrors";
import { toast } from "@/shared/lib/toast";
import { Dialog } from "@/shared/ui/Dialog";
import { Select } from "@/shared/ui/Select";
import { TimeSelect } from "@/shared/ui/TimeSelect";
import {
  Field,
  FieldError,
  FormAlert,
  SecondaryButton,
  SubmitButton,
  describedBy,
  inputClassName,
} from "@/shared/ui/form";
import { CalendarIcon, CloseIcon, MapIcon } from "@/shared/ui/icons";
import type { MapArea, MapPin, MapSpot } from "@/shared/ui/MapView";
import { useAddPlanItem, useUpdatePlanItem, type PlanItem } from "../api/itinerary";
import { spotPlace } from "../api/places";
import {
  activitySchema,
  CATEGORIES,
  dayChip,
  dayTitle,
  emptyActivity,
  hhmm,
  inPlanOrder,
  formToItem,
  itemToForm,
  SERVER_FIELDS,
  spotToActivity,
  type ActivityForm,
  type ActivityValues,
} from "../model/plan";
import { CategoryIcon } from "./CategoryIcon";
import { PlaceMapPicker } from "./PlaceMapPicker";
import { PlaceSearch } from "./PlaceSearch";
import styles from "./itinerary.module.css";

interface ActivityDialogProps {
  open: boolean;
  onClose: () => void;
  tripId: string;
  tripTitle: string;
  /** The trip's country (ISO code): place suggestions come from there. */
  country?: string;
  days: string[];
  /** The day a new activity goes on. */
  day: string;
  /** Edit this item instead of adding a new one. */
  item?: PlanItem | null;
  /** Starting values for a new activity (e.g. a sight picked on the map). */
  prefill?: Partial<ActivityForm>;
  /** The trip's plan, so the map picker shows the chosen day's other stops. */
  planItems?: PlanItem[];
  /** Where the trip's country is, for the map picker when the day has no pins. */
  area?: MapArea | null;
  /** The day the saved activity is on, so the page can show it. */
  onSaved?: (day: string) => void;
}

const FORM_ID = "activity-form";

/** Board AddActivity: add an activity to a day, or edit one. */
export function ActivityDialog({
  open,
  onClose,
  tripId,
  tripTitle,
  country,
  days,
  day,
  item,
  prefill,
  planItems = [],
  area,
  onSaved,
}: ActivityDialogProps) {
  const [picking, setPicking] = useState(false);
  const add = useAddPlanItem(tripId);
  const update = useUpdatePlanItem(tripId);
  const [alert, setAlert] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { errors },
  } = useForm<ActivityForm, unknown, ActivityValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: emptyActivity(day),
  });

  // a fresh form every time the dialog opens
  useEffect(() => {
    if (!open) return;
    reset(item ? itemToForm(item) : { ...emptyActivity(day), ...prefill });
  }, [open, item, day, prefill, reset]);

  // the error message goes with the dialog, so the next opening starts clean
  const close = () => {
    setAlert(null);
    onClose();
  };

  const saving = add.isPending || update.isPending;
  const chosenDay = useWatch({ control, name: "day" });
  const place = useWatch({ control, name: "place" });
  const pin = useWatch({ control, name: "pin" });
  const title = useWatch({ control, name: "title" });
  const start = useWatch({ control, name: "start" });

  // the chosen day's plan with this activity in it (where its time puts it), numbered like
  // the day's list, so the picker shows the route as it will be
  const dayPlan = inPlanOrder(
    [
      ...planItems
        .filter((i) => i.day === chosenDay && i.id !== item?.id)
        .map((i) => ({
          id: i.id,
          time: hhmm(i.start_time),
          title: i.title,
          at: i.lat != null && i.lng != null ? { lat: i.lat, lng: i.lng } : null,
        })),
      {
        id: "this",
        time: start ?? "",
        title: title?.trim() || place || "This activity",
        at: pin ? { lat: pin.lat, lng: pin.lng } : null,
      },
    ],
    (s) => s.time,
  );
  // the search prefers places near the day's stops (else the trip's country)
  const dayPins = dayPlan.filter((s) => s.at && s.id !== "this").map((s) => s.at!);
  const searchNear = dayPins.length
    ? {
        lat: dayPins.reduce((sum, a) => sum + a.lat, 0) / dayPins.length,
        lng: dayPins.reduce((sum, a) => sum + a.lng, 0) / dayPins.length,
      }
    : area
      ? { lat: area.lat, lng: area.lng }
      : null;
  const pickerPins: MapPin[] = dayPlan.flatMap((s, index) =>
    s.at
      ? [
          {
            id: s.id,
            ...s.at,
            label: String(index + 1),
            title: `${index + 1}. ${s.title}${s.id === "this" ? " (this activity)" : ""}`,
            name: s.title,
            // every planned pin opens a card; this activity's offers Remove
            selectable: true,
          },
        ]
      : [],
  );

  /** A place chosen on the map: it fills the Place field (and the title, if still empty). */
  async function applySpot(spot: MapSpot) {
    const { place: text, pin: picked } = await spotPlace(spot);
    setValue("place", text, { shouldDirty: true, shouldValidate: true });
    setValue("pin", picked, { shouldDirty: true });
    // a saved activity: the map shows the new place straight away
    if (item) {
      update.mutate(
        {
          id: item.id,
          place: text,
          lat: picked.lat,
          lng: picked.lng,
          place_id: picked.placeId,
        },
        {
          onSuccess: () => toast(`Place changed to ${text}`),
          onError: (e) => toast(e instanceof Error ? e.message : "We couldn't change the place"),
        },
      );
    }
    if (!title?.trim() && spot.name) {
      const suggested = spotToActivity(spot);
      setValue("title", suggested.title ?? "", { shouldDirty: true });
      if (suggested.category) setValue("category", suggested.category, { shouldDirty: true });
    }
  }
  const placeHint = pin
    ? "Pinned on the map."
    : place?.trim()
      ? "Not on the map yet: pick a suggestion to pin it."
      : "Search a place to pin it on the day's map, or type any text.";

  const onSubmit = handleSubmit(async (values) => {
    setAlert(null);
    const body = formToItem(values);
    try {
      if (item) await update.mutateAsync({ id: item.id, ...body });
      else await add.mutateAsync(body);
      toast(item ? "Activity updated" : "Activity added");
      onSaved?.(body.day);
      close();
    } catch (error) {
      setAlert(applyServerErrors(error, setError, SERVER_FIELDS));
    }
  });

  const editing = !!item;
  return (
    <Dialog
      open={open}
      onClose={close}
      width={620}
      title={editing ? "Edit activity" : "Add activity"}
      subtitle={`${chosenDay ? dayTitle(chosenDay) : ""} · ${tripTitle}`}
      footer={
        <>
          <SecondaryButton onClick={close}>Cancel</SecondaryButton>
          <SubmitButton
            form={FORM_ID}
            loading={saving}
            style={{ width: "auto", padding: "0 24px" }}
          >
            {editing ? "Save changes" : "Add activity"}
          </SubmitButton>
        </>
      }
    >
      <form id={FORM_ID} noValidate onSubmit={onSubmit} className={styles.form}>
        {alert ? <FormAlert>{alert}</FormAlert> : null}

        <Field id="act-title" label="Activity *" error={errors.title?.message}>
          <input
            id="act-title"
            data-autofocus
            className={inputClassName}
            placeholder="E.g. Visit Senso-ji Temple"
            autoComplete="off"
            maxLength={140}
            aria-invalid={!!errors.title}
            aria-describedby={describedBy("act-title", errors.title?.message)}
            {...register("title")}
          />
        </Field>

        <Controller
          control={control}
          name="category"
          render={({ field }) => (
            <fieldset className={styles.fieldset}>
              <legend className={styles.legend}>Category</legend>
              <div className={styles.chips}>
                {CATEGORIES.map((c) => (
                  <label key={c.id} className={styles.chip}>
                    <input
                      type="radio"
                      name={field.name}
                      value={c.id}
                      checked={field.value === c.id}
                      onChange={() => field.onChange(c.id)}
                      className="sr-only"
                    />
                    <CategoryIcon category={c.id} size={14} bare />
                    {c.label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        />

        <div className={styles.whenRow}>
          <Field id="act-day" label="Day" icon={<CalendarIcon size={15} />}>
            <Controller
              control={control}
              name="day"
              render={({ field }) => (
                <Select
                  id="act-day"
                  ref={field.ref}
                  label="Day of the trip"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  options={days.map((d, i) => {
                    const chip = dayChip(d);
                    return {
                      value: d,
                      label: `${chip.weekday}, ${chip.date}`,
                      hint: `Day ${i + 1}`,
                    };
                  })}
                />
              )}
            />
          </Field>
          <Field id="act-start" label="Start">
            <Controller
              control={control}
              name="start"
              render={({ field }) => (
                <TimeSelect
                  id="act-start"
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  describedBy="act-time-hint"
                />
              )}
            />
          </Field>
          <Field id="act-end" label="End" error={errors.end?.message}>
            <Controller
              control={control}
              name="end"
              render={({ field }) => (
                <TimeSelect
                  id="act-end"
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  invalid={!!errors.end}
                  describedBy={describedBy("act-end", errors.end?.message) ?? "act-time-hint"}
                />
              )}
            />
          </Field>
        </div>
        <p id="act-time-hint" className={styles.hint}>
          Times are optional. Activities without a time go at the end of the day.
        </p>

        <Field
          id="act-place"
          label="Place"
          icon={
            <button
              type="button"
              className={styles.placeMapButton}
              aria-label="Choose on the map"
              title="Choose on the map"
              onClick={() => setPicking(true)}
            >
              <MapIcon size={16} />
            </button>
          }
          error={errors.place?.message}
          hint={placeHint}
          trailing={
            place ? (
              <button
                type="button"
                className={styles.clearField}
                aria-label="Clear the place"
                onClick={() => {
                  setValue("place", "", { shouldDirty: true });
                  setValue("pin", null, { shouldDirty: true });
                }}
              >
                <CloseIcon size={12} />
              </button>
            ) : null
          }
        >
          <Controller
            control={control}
            name="place"
            render={({ field }) => (
              <PlaceSearch
                id="act-place"
                ref={field.ref}
                value={field.value}
                pin={pin}
                country={country}
                near={searchNear}
                invalid={!!errors.place}
                describedBy={describedBy("act-place", errors.place?.message, placeHint)}
                onBlur={field.onBlur}
                onText={(text) => {
                  field.onChange(text);
                  // the typed text no longer matches the picked place
                  if (pin) setValue("pin", null, { shouldDirty: true });
                }}
                onPick={(p) => {
                  field.onChange(p.name);
                  setValue("pin", { lat: p.lat, lng: p.lng, placeId: p.id }, { shouldDirty: true });
                }}
              />
            )}
          />
        </Field>

        <div className={styles.fieldset}>
          <label htmlFor="act-notes" className={styles.legend}>
            Notes
          </label>
          <textarea
            id="act-notes"
            className={styles.textarea}
            placeholder="E.g. Go early before the crowds."
            aria-invalid={!!errors.notes}
            aria-describedby={errors.notes ? "act-notes-error" : undefined}
            {...register("notes")}
          />
          {errors.notes?.message ? (
            <FieldError id="act-notes-error">{errors.notes.message}</FieldError>
          ) : null}
        </div>
      </form>
      <PlaceMapPicker
        open={picking}
        onClose={() => {
          setPicking(false);
          // back in the form at the place field (the map button stays plain, no ring)
          requestAnimationFrame(() => document.getElementById("act-place")?.focus());
        }}
        onPick={(spot) => void applySpot(spot)}
        pins={pickerPins}
        area={area}
        dayLabel={chosenDay ? dayTitle(chosenDay) : tripTitle}
        country={country}
        chosen={pin ? { lat: pin.lat, lng: pin.lng, name: place || "Chosen place" } : null}
        onRemove={() => {
          setValue("place", "", { shouldDirty: true });
          setValue("pin", null, { shouldDirty: true });
          // a saved activity: it leaves the map straight away
          if (item) {
            update.mutate(
              { id: item.id, place: null, lat: null, lng: null, place_id: null },
              {
                onSuccess: () => toast(`Place removed from ${item.title}`),
                onError: (e) =>
                  toast(e instanceof Error ? e.message : "We couldn't remove the place"),
              },
            );
          }
        }}
      />
    </Dialog>
  );
}
