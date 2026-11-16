"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { ApiError } from "@/shared/api/client";
import { toast } from "@/shared/lib/toast";
import { Dialog } from "@/shared/ui/Dialog";
import {
  describedBy,
  Field,
  FormAlert,
  inputClassName,
  SecondaryButton,
  SubmitButton,
} from "@/shared/ui/form";
import { useUpdateProfile, type Profile } from "../api/people";
import { AvatarPicker } from "./AvatarPicker";
import {
  BIO_MAX,
  editProfileSchema,
  type EditProfileData,
  type EditProfileValues,
} from "../model/editProfile";
import { PencilIcon } from "./peopleIcons";
import styles from "./people.module.css";

const FORM_ID = "edit-profile";

/** Name, username, home town and bio. Passport details are edited in Settings, never here. */
export function EditProfileDialog({
  open,
  profile,
  onClose,
}: {
  open: boolean;
  profile: Profile;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Edit profile"
      subtitle="Other travellers see this on your profile"
      icon={<PencilIcon size={18} />}
      width={520}
      footer={
        <>
          <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
          <SubmitButton form={FORM_ID} style={{ width: "auto", padding: "0 24px" }}>
            Save
          </SubmitButton>
        </>
      }
    >
      {/* remounts on every open, so it starts from the saved profile */}
      {open ? (
        <>
          <AvatarPicker profile={profile} />
          <EditForm profile={profile} onDone={onClose} />
        </>
      ) : null}
    </Dialog>
  );
}

function EditForm({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const save = useUpdateProfile();
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<EditProfileValues, unknown, EditProfileData>({
    resolver: zodResolver(editProfileSchema),
    defaultValues: {
      name: profile.name,
      username: profile.username,
      location: profile.location ?? "",
      bio: profile.bio ?? "",
    },
  });
  const bio = useWatch({ control, name: "bio" }) ?? "";
  const handle = (useWatch({ control, name: "username" }) ?? "").trim().replace(/^@/, "");

  const onSubmit = (values: EditProfileData) =>
    save.mutate(values, {
      onSuccess: () => {
        toast("Profile saved");
        onDone();
      },
      onError: (error) => {
        if (!(error instanceof ApiError)) return;
        Object.entries(error.fieldErrors).forEach(([field, message], i) => {
          if (field in values) {
            setError(field as keyof EditProfileValues, { message }, { shouldFocus: i === 0 });
          }
        });
      },
    });

  const formError =
    save.error instanceof ApiError && Object.keys(save.error.fieldErrors).length === 0
      ? save.error.message
      : null;

  return (
    <form id={FORM_ID} noValidate className={styles.form} onSubmit={handleSubmit(onSubmit)}>
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <Field id="ep-name" label="Name" error={errors.name?.message}>
        <input
          id="ep-name"
          className={inputClassName}
          autoComplete="name"
          data-autofocus
          aria-invalid={!!errors.name}
          aria-describedby={describedBy("ep-name", errors.name?.message)}
          {...register("name")}
        />
      </Field>
      <Field
        id="ep-username"
        label="Username"
        icon={<span className={styles.at}>@</span>}
        error={errors.username?.message}
        hint={`Your profile link: ${window.location.host}/u/${handle.toLowerCase() || "username"}`}
      >
        <input
          id="ep-username"
          className={inputClassName}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={!!errors.username}
          aria-describedby={describedBy("ep-username", errors.username?.message, true)}
          {...register("username")}
        />
      </Field>
      <Field id="ep-location" label="Home town (optional)" error={errors.location?.message}>
        <input
          id="ep-location"
          className={inputClassName}
          placeholder="Kuala Lumpur, Malaysia"
          aria-invalid={!!errors.location}
          aria-describedby={describedBy("ep-location", errors.location?.message)}
          {...register("location")}
        />
      </Field>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <label htmlFor="ep-bio" style={{ fontSize: 12, fontWeight: 600, color: "var(--ink)" }}>
          Bio (optional)
        </label>
        <textarea
          id="ep-bio"
          className={styles.textarea}
          placeholder="What kind of trips do you like?"
          aria-invalid={!!errors.bio}
          aria-describedby="ep-bio-count"
          {...register("bio")}
        />
        <span id="ep-bio-count" className={styles.counter} aria-live="polite">
          {errors.bio?.message ?? `${bio.length} / ${BIO_MAX}`}
        </span>
      </div>
    </form>
  );
}
