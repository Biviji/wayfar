"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import {
  Controller,
  useForm,
  useWatch,
  type Control,
  type FieldValues,
  type Path,
  type UseFormRegisterReturn,
} from "react-hook-form";
import { applyServerErrors } from "@/shared/lib/formErrors";
import { toast } from "@/shared/lib/toast";
import { DateSelect } from "@/shared/ui/DateSelect";
import { Dialog } from "@/shared/ui/Dialog";
import {
  Checkbox,
  Field,
  FieldError,
  FormAlert,
  SecondaryButton,
  SubmitButton,
  describedBy,
  inputClassName,
} from "@/shared/ui/form";
import { BedIcon, CalendarIcon, MapIcon, PinIcon, PlaneIcon, UsersIcon } from "@/shared/ui/icons";
import { TimeSelect } from "@/shared/ui/TimeSelect";
import { useSaveBooking, type Booking, type BookingKind } from "../api/bookings";
import { spotPlace, useCountryArea } from "../api/places";
import {
  TICKET_TYPES,
  flightBody,
  flightForm,
  flightSchema,
  looseRange,
  placeBody,
  placeForm,
  placeSchema,
  stayBody,
  stayForm,
  staySchema,
  ticketBody,
  ticketForm,
  ticketSchema,
  type BookingPin,
  type FlightForm,
  type PlaceForm,
  type StayForm,
  type TicketForm,
} from "../model/bookings";
import { dayChip } from "../model/plan";
import { BookingIcon } from "./BookingIcon";
import { PlaceMapPicker } from "./PlaceMapPicker";
import styles from "./itinerary.module.css";

export interface BookingTrip {
  id: string;
  title: string;
  /** The trip's country (ISO code), for the map picker. */
  destination?: string;
  destinationName: string;
  startDate: string | null;
  endDate: string | null;
  dates: string;
}

interface DialogProps {
  open: boolean;
  onClose: () => void;
  trip: BookingTrip;
  /** Edit this booking instead of adding one. */
  booking?: Booking | null;
}

/* ---------------- shared pieces ---------------- */

/** Saves the booking; shows server-side errors on the matching fields. */
function useSave<T extends FieldValues>(
  trip: BookingTrip,
  kind: BookingKind,
  booking: Booking | null | undefined,
  setError: Parameters<typeof applyServerErrors<T>>[1],
  fields: Record<string, Path<T>>,
  close: () => void,
) {
  const save = useSaveBooking(trip.id);
  const [alert, setAlert] = useState<string | null>(null);
  const run = async (body: unknown, label: string) => {
    setAlert(null);
    try {
      // the body matches `kind` (built by the kind's own *Body helper)
      await save.mutateAsync({ kind, id: booking?.id, body } as Parameters<
        typeof save.mutateAsync
      >[0]);
      toast(booking ? `${label} updated` : `${label} added`);
      close();
    } catch (error) {
      setAlert(applyServerErrors(error, setError, fields));
    }
  };
  return { run, saving: save.isPending, alert, clearAlert: () => setAlert(null) };
}

function TextInput({
  id,
  label,
  error,
  icon,
  registration,
  ...props
}: {
  id: string;
  label: ReactNode;
  error?: string;
  icon?: ReactNode;
  registration: UseFormRegisterReturn;
} & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field id={id} label={label} error={error} icon={icon}>
      <input
        id={id}
        className={inputClassName}
        autoComplete="off"
        aria-invalid={!!error}
        aria-describedby={describedBy(id, error)}
        {...props}
        {...registration}
      />
    </Field>
  );
}

/**
 * An address you can type, or choose on the map (the map button, as in an activity's Place
 * field). A spot from the map also pins the booking; typing over it drops the pin. With `name`,
 * a named place from the map (a hotel, a museum) also fills in the booking's name, unless the
 * traveller has typed their own.
 */
function AddressInput({
  id,
  label,
  placeholder,
  error,
  registration,
  trip,
  text,
  pin,
  setText,
  setPin,
  name,
}: {
  id: string;
  label: ReactNode;
  placeholder: string;
  error?: string;
  registration: UseFormRegisterReturn;
  trip: BookingTrip;
  text: string;
  pin: BookingPin;
  setText: (text: string) => void;
  setPin: (pin: BookingPin) => void;
  name?: { value: string; set: (name: string) => void };
}) {
  const [picking, setPicking] = useState(false);
  // the name the map filled in last, so a later pick may replace it
  const filled = useRef<string | null>(null);
  const area = useCountryArea(trip.destination ?? "", trip.destinationName);
  const hint = pin ? "Pinned on the map." : undefined;
  return (
    <>
      <Field
        id={id}
        label={label}
        error={error}
        hint={hint}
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
      >
        <input
          id={id}
          className={inputClassName}
          autoComplete="off"
          placeholder={placeholder}
          aria-invalid={!!error}
          aria-describedby={describedBy(id, error, hint)}
          {...registration}
          onChange={(e) => {
            if (pin) setPin(null);
            void registration.onChange(e);
          }}
        />
      </Field>
      <PlaceMapPicker
        open={picking}
        onClose={() => {
          setPicking(false);
          requestAnimationFrame(() => document.getElementById(id)?.focus());
        }}
        onPick={(spot) =>
          void spotPlace(spot, { address: !!name }).then(
            ({ place, pin: picked, name: placeName }) => {
              setText(place);
              setPin(picked);
              const own = name?.value.trim() ?? "";
              if (name && placeName && (!own || own === filled.current)) {
                const value = placeName.slice(0, 120);
                name.set(value);
                filled.current = value;
              }
            },
          )
        }
        pins={[]}
        area={area.data}
        dayLabel={trip.title}
        country={trip.destination}
        chosen={pin ? { lat: pin.lat, lng: pin.lng, name: text || "Chosen place" } : null}
        onRemove={() => setPin(null)}
      />
    </>
  );
}

/** A date field with the Wayfar calendar (no browser date popup). */
function DateInput<T extends FieldValues>({
  id,
  label,
  control,
  name,
  error,
  min,
  max,
}: {
  id: string;
  label: ReactNode;
  control: Control<T>;
  name: Path<T>;
  error?: string;
  min?: string;
  max?: string;
}) {
  return (
    <Field id={id} label={label} error={error} icon={<CalendarIcon size={15} />}>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <DateSelect
            id={id}
            ref={field.ref}
            value={field.value ?? ""}
            onChange={field.onChange}
            onBlur={field.onBlur}
            min={min}
            max={max}
            openTo={min}
            invalid={!!error}
            describedBy={describedBy(id, error)}
          />
        )}
      />
    </Field>
  );
}

/** A time field: typed or picked from the Wayfar hours | minutes list. */
function TimeInput<T extends FieldValues>({
  id,
  label,
  control,
  name,
  error,
  hintId,
}: {
  id: string;
  label: ReactNode;
  control: Control<T>;
  name: Path<T>;
  error?: string;
  /** A hint under the fields that describes this one. */
  hintId?: string;
}) {
  return (
    <Field id={id} label={label} error={error}>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <TimeSelect
            id={id}
            ref={field.ref}
            value={field.value ?? ""}
            onChange={field.onChange}
            onBlur={field.onBlur}
            invalid={!!error}
            describedBy={describedBy(id, error) ?? hintId}
          />
        )}
      />
    </Field>
  );
}

function Shell({
  open,
  close,
  title,
  kind,
  subtitle,
  formId,
  saving,
  saveLabel,
  alert,
  children,
}: {
  open: boolean;
  close: () => void;
  title: string;
  kind: BookingKind;
  subtitle: string;
  formId: string;
  saving: boolean;
  saveLabel: string;
  alert: string | null;
  children: ReactNode;
}) {
  return (
    <Dialog
      open={open}
      onClose={close}
      width={580}
      title={title}
      subtitle={subtitle}
      icon={<BookingIcon kind={kind} bare />}
      footer={
        <>
          <SecondaryButton onClick={close}>Cancel</SecondaryButton>
          <SubmitButton form={formId} loading={saving} style={{ width: "auto", padding: "0 24px" }}>
            {saveLabel}
          </SubmitButton>
        </>
      }
    >
      <div className={styles.form}>
        {alert ? <FormAlert>{alert}</FormAlert> : null}
        {children}
      </div>
    </Dialog>
  );
}

const tripLine = (trip: BookingTrip) => `${trip.title} · ${trip.dates}`;

/* ---------------- flight ---------------- */

const FLIGHT_FIELDS = {
  title: "title",
  start_date: "date",
  start_time: "departs",
  end_time: "arrives",
  from_place: "from",
  to_place: "to",
  reference: "reference",
} as const;

export function FlightDialog({ open, onClose, trip, booking }: DialogProps) {
  const form = useForm<FlightForm, unknown, Parameters<typeof flightBody>[0]>({
    resolver: zodResolver(flightSchema),
    defaultValues: flightForm(),
  });
  const { register, handleSubmit, reset, setError, control, formState } = form;
  const errors = formState.errors;
  const save = useSave<FlightForm>(trip, "flight", booking, setError, FLIGHT_FIELDS, onClose);
  const close = () => {
    save.clearAlert();
    onClose();
  };
  useEffect(() => {
    if (open) reset(flightForm(booking ?? undefined, trip.startDate ?? ""));
  }, [open, booking, trip.startDate, reset]);
  const range = trip.startDate && trip.endDate ? looseRange(trip.startDate, trip.endDate) : null;

  return (
    <Shell
      open={open}
      close={close}
      kind="flight"
      title={booking ? "Edit flight" : "Add flight"}
      subtitle={tripLine(trip)}
      formId="flight-form"
      saving={save.saving}
      saveLabel="Save flight"
      alert={save.alert}
    >
      <form
        id="flight-form"
        noValidate
        className={styles.form}
        onSubmit={handleSubmit((v) => save.run(flightBody(v), "Flight"))}
      >
        <div className={styles.pair}>
          <TextInput
            id="fl-number"
            label="Flight number *"
            icon={<PlaneIcon size={15} />}
            placeholder="MH 88"
            data-autofocus
            error={errors.title?.message}
            registration={register("title")}
          />
          <DateInput
            id="fl-date"
            label="Date *"
            control={control}
            name="date"
            min={range?.min}
            max={range?.max}
            error={errors.date?.message}
          />
        </div>
        <div className={styles.pair}>
          <TextInput
            id="fl-from"
            label="From"
            placeholder="KUL Kuala Lumpur"
            error={errors.from?.message}
            registration={register("from")}
          />
          <TextInput
            id="fl-to"
            label="To"
            placeholder="NRT Tokyo Narita"
            error={errors.to?.message}
            registration={register("to")}
          />
        </div>
        <div className={styles.pair}>
          <TimeInput
            id="fl-departs"
            label="Departs"
            control={control}
            name="departs"
            error={errors.departs?.message}
          />
          <TimeInput
            id="fl-arrives"
            label="Arrives"
            control={control}
            name="arrives"
            error={errors.arrives?.message}
            hintId="fl-arrives-hint"
          />
        </div>
        <p id="fl-arrives-hint" className={styles.hint}>
          An arrival time earlier than the departure counts as the next day.
        </p>
        <TextInput
          id="fl-ref"
          label="Booking reference"
          placeholder="X7K2QP"
          error={errors.reference?.message}
          registration={register("reference")}
        />
      </form>
    </Shell>
  );
}

/* ---------------- stay ---------------- */

const STAY_FIELDS = {
  title: "title",
  address: "address",
  start_date: "checkIn",
  start_time: "checkInTime",
  end_date: "checkOut",
  end_time: "checkOutTime",
  quantity: "guests",
  reference: "reference",
} as const;

export function StayDialog({ open, onClose, trip, booking }: DialogProps) {
  const form = useForm<StayForm, unknown, Parameters<typeof stayBody>[0]>({
    resolver: zodResolver(staySchema),
    defaultValues: stayForm(),
  });
  const { register, handleSubmit, reset, setError, control, formState } = form;
  const address = useWatch({ control, name: "address" });
  const title = useWatch({ control: control, name: "title" });
  const pin = useWatch({ control, name: "pin" });
  const errors = formState.errors;
  const save = useSave<StayForm>(trip, "stay", booking, setError, STAY_FIELDS, onClose);
  const close = () => {
    save.clearAlert();
    onClose();
  };
  useEffect(() => {
    if (open) reset(stayForm(booking ?? undefined, trip.startDate ?? "", trip.endDate ?? ""));
  }, [open, booking, trip.startDate, trip.endDate, reset]);
  const range = trip.startDate && trip.endDate ? looseRange(trip.startDate, trip.endDate) : null;

  return (
    <Shell
      open={open}
      close={close}
      kind="stay"
      title={booking ? "Edit stay" : "Add stay"}
      subtitle={tripLine(trip)}
      formId="stay-form"
      saving={save.saving}
      saveLabel="Save stay"
      alert={save.alert}
    >
      <form
        id="stay-form"
        noValidate
        className={styles.form}
        onSubmit={handleSubmit((v) => save.run(stayBody(v), "Stay"))}
      >
        <TextInput
          id="st-name"
          label="Hotel or property *"
          icon={<BedIcon size={15} />}
          placeholder="Shinjuku Granbell Hotel"
          data-autofocus
          error={errors.title?.message}
          registration={register("title")}
        />
        <AddressInput
          id="st-address"
          label="Address"
          placeholder="2-14-5 Kabukicho, Shinjuku City, Tokyo"
          error={errors.address?.message}
          registration={register("address")}
          trip={trip}
          text={address}
          pin={pin ?? null}
          setText={(t) => form.setValue("address", t, { shouldDirty: true, shouldValidate: true })}
          setPin={(p) => form.setValue("pin", p, { shouldDirty: true })}
          name={{
            value: title,
            set: (n) => form.setValue("title", n, { shouldDirty: true, shouldValidate: true }),
          }}
        />
        <div className={styles.pair}>
          <DateInput
            id="st-in"
            label="Check-in *"
            control={control}
            name="checkIn"
            min={range?.min}
            max={range?.max}
            error={errors.checkIn?.message}
          />
          <TimeInput id="st-in-time" label="Check-in time" control={control} name="checkInTime" />
        </div>
        <div className={styles.pair}>
          <DateInput
            id="st-out"
            label="Check-out *"
            control={control}
            name="checkOut"
            min={range?.min}
            max={range?.max}
            error={errors.checkOut?.message}
          />
          <TimeInput
            id="st-out-time"
            label="Check-out time"
            control={control}
            name="checkOutTime"
          />
        </div>
        <div className={styles.pair}>
          <TextInput
            id="st-guests"
            label="Guests"
            icon={<UsersIcon size={15} />}
            inputMode="numeric"
            placeholder="2"
            error={errors.guests?.message}
            registration={register("guests")}
          />
          <TextInput
            id="st-ref"
            label="Confirmation number"
            placeholder="BK-4471-9083"
            error={errors.reference?.message}
            registration={register("reference")}
          />
        </div>
      </form>
    </Shell>
  );
}

/* ---------------- ticket ---------------- */

const TICKET_FIELDS = {
  title: "title",
  subtype: "type",
  start_date: "date",
  start_time: "time",
  quantity: "tickets",
  address: "location",
  reference: "reference",
} as const;

export function TicketDialog({ open, onClose, trip, booking }: DialogProps) {
  const form = useForm<TicketForm, unknown, Parameters<typeof ticketBody>[0]>({
    resolver: zodResolver(ticketSchema),
    defaultValues: ticketForm(),
  });
  const { register, handleSubmit, reset, setError, control, formState } = form;
  const location = useWatch({ control, name: "location" });
  const title = useWatch({ control: control, name: "title" });
  const pin = useWatch({ control, name: "pin" });
  const errors = formState.errors;
  const save = useSave<TicketForm>(trip, "ticket", booking, setError, TICKET_FIELDS, onClose);
  const close = () => {
    save.clearAlert();
    onClose();
  };
  useEffect(() => {
    if (open) reset(ticketForm(booking ?? undefined, trip.startDate ?? ""));
  }, [open, booking, trip.startDate, reset]);

  return (
    <Shell
      open={open}
      close={close}
      kind="ticket"
      title={booking ? "Edit ticket or activity" : "Add ticket or activity"}
      subtitle={tripLine(trip)}
      formId="ticket-form"
      saving={save.saving}
      saveLabel="Save ticket"
      alert={save.alert}
    >
      <form
        id="ticket-form"
        noValidate
        className={styles.form}
        onSubmit={handleSubmit((v) => save.run(ticketBody(v, !!booking), "Ticket"))}
      >
        <TextInput
          id="tk-name"
          label="Name *"
          placeholder="teamLab Planets TOKYO"
          data-autofocus
          error={errors.title?.message}
          registration={register("title")}
        />
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <fieldset className={styles.fieldset}>
              <legend className={styles.legend}>Type</legend>
              <div className={styles.chips}>
                {TICKET_TYPES.map((t) => (
                  <label key={t.id} className={styles.chip}>
                    <input
                      type="radio"
                      name={field.name}
                      value={t.id}
                      checked={field.value === t.id}
                      onChange={() => field.onChange(t.id)}
                      className="sr-only"
                    />
                    {t.label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        />
        <div className={styles.whenRow}>
          <DateInput
            id="tk-date"
            label="Date *"
            control={control}
            name="date"
            min={trip.startDate ?? undefined}
            max={trip.endDate ?? undefined}
            error={errors.date?.message}
          />
          <TimeInput id="tk-time" label="Time" control={control} name="time" />
          <TextInput
            id="tk-count"
            label="Tickets"
            icon={<UsersIcon size={15} />}
            inputMode="numeric"
            placeholder="2"
            error={errors.tickets?.message}
            registration={register("tickets")}
          />
        </div>
        <AddressInput
          id="tk-location"
          label="Location"
          placeholder="Toyosu, Koto City, Tokyo"
          error={errors.location?.message}
          registration={register("location")}
          trip={trip}
          text={location}
          pin={pin ?? null}
          setText={(t) => form.setValue("location", t, { shouldDirty: true, shouldValidate: true })}
          setPin={(p) => form.setValue("pin", p, { shouldDirty: true })}
          name={{
            value: title,
            set: (n) => form.setValue("title", n, { shouldDirty: true, shouldValidate: true }),
          }}
        />
        <TextInput
          id="tk-ref"
          label="Booking reference"
          error={errors.reference?.message}
          registration={register("reference")}
        />
        {!booking ? (
          <Checkbox id="tk-plan" {...register("addToPlan")}>
            <TicketPlanLabel control={control} />
          </Checkbox>
        ) : null}
      </form>
    </Shell>
  );
}

function TicketPlanLabel({ control }: { control: Control<TicketForm> }) {
  const date = useWatch({ control, name: "date" });
  const c = date ? dayChip(date) : null;
  return <>Also add to the itinerary{c ? ` on ${c.weekday}, ${c.date}` : ""}</>;
}

/* ---------------- place ---------------- */

const PLACE_FIELDS = { title: "title", address: "address", notes: "notes" } as const;

export function PlaceDialog({ open, onClose, trip, booking }: DialogProps) {
  const form = useForm<PlaceForm, unknown, Parameters<typeof placeBody>[0]>({
    resolver: zodResolver(placeSchema),
    defaultValues: placeForm(),
  });
  const { register, handleSubmit, reset, setError, formState } = form;
  const address = useWatch({ control: form.control, name: "address" });
  const title = useWatch({ control: form.control, name: "title" });
  const pin = useWatch({ control: form.control, name: "pin" });
  const errors = formState.errors;
  const save = useSave<PlaceForm>(trip, "place", booking, setError, PLACE_FIELDS, onClose);
  const close = () => {
    save.clearAlert();
    onClose();
  };
  useEffect(() => {
    if (open) reset(placeForm(booking ?? undefined));
  }, [open, booking, reset]);

  return (
    <Shell
      open={open}
      close={close}
      kind="place"
      title={booking ? "Edit place" : "Add place"}
      subtitle={`Places you want to visit in ${trip.destinationName}`}
      formId="place-form"
      saving={save.saving}
      saveLabel={booking ? "Save place" : "Add place"}
      alert={save.alert}
    >
      <form
        id="place-form"
        noValidate
        className={styles.form}
        onSubmit={handleSubmit((v) => save.run(placeBody(v), "Place"))}
      >
        <TextInput
          id="pl-name"
          label="Place *"
          icon={<PinIcon size={15} />}
          placeholder="Meiji Jingu"
          data-autofocus
          error={errors.title?.message}
          registration={register("title")}
        />
        <AddressInput
          id="pl-address"
          label="Area or address"
          placeholder="Shibuya City, Tokyo"
          error={errors.address?.message}
          registration={register("address")}
          trip={trip}
          text={address}
          pin={pin ?? null}
          setText={(t) => form.setValue("address", t, { shouldDirty: true, shouldValidate: true })}
          setPin={(p) => form.setValue("pin", p, { shouldDirty: true })}
          name={{
            value: title,
            set: (n) => form.setValue("title", n, { shouldDirty: true, shouldValidate: true }),
          }}
        />
        <div className={styles.fieldset}>
          <label htmlFor="pl-notes" className={styles.legend}>
            Notes
          </label>
          <textarea
            id="pl-notes"
            className={styles.textarea}
            placeholder="E.g. Best early in the morning."
            aria-invalid={!!errors.notes}
            aria-describedby={errors.notes ? "pl-notes-error" : undefined}
            {...register("notes")}
          />
          {errors.notes?.message ? (
            <FieldError id="pl-notes-error">{errors.notes.message}</FieldError>
          ) : null}
        </div>
        <p className={styles.hint} style={{ margin: 0 }}>
          <CalendarIcon size={12} /> Places aren&apos;t on a day yet: add them to a day in the plan
          when you know when you&apos;ll go.
        </p>
      </form>
    </Shell>
  );
}
