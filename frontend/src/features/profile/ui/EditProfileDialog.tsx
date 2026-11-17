"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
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

const valuesOf = (p: Profile): EditProfileValues => ({
  name: p.name,
  username: p.username,
  location: p.location ?? "",
  bio: p.bio ?? "",
});

/**
 * Photo, name, username, home town and bio. Passport details are edited in Settings, never
 * here. The photo saves on its own as soon as it's picked; the rest saves with Save.
 */
export function EditProfileDialog({
  open,
  profile,
  onClose,
}: {
  open: boolean;
  profile: Profile;
  onClose: () => void;
}) {
  const save = useUpdateProfile();
  const form = useForm<EditProfileValues, unknown, EditProfileData>({
    resolver: zodResolver(editProfileSchema),
    defaultValues: valuesOf(profile),
  });
  const {
    register,
    handleSubmit,
    setError,
    reset,
    control,
    formState: { errors, isDirty },
  } = form;

  // every open starts from the saved profile
  useEffect(() => {
    if (open) {
      reset(valuesOf(profile));
      save.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the dialog opens
  }, [open]);

  const bio = useWatch({ control, name: "bio" }) ?? "";
  const handle = (useWatch({ control, name: "username" }) ?? "").trim().replace(/^@/, "");
  const link = `${typeof window === "undefined" ? "" : window.location.host}/u/${
    handle.toLowerCase() || "username"
  }`;
  const [copied, setCopied] = useState(false);

  const onSubmit = (values: EditProfileData) => {
    if (!isDirty) return onClose(); // nothing changed: no request, no "saved" toast
    save.mutate(values, {
      onSuccess: () => {
        toast("Profile saved");
        onClose();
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
  };

  const formError =
    save.error instanceof ApiError && Object.keys(save.error.fieldErrors).length === 0
      ? save.error.message
      : null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.protocol}//${link}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast("Couldn't copy the link");
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Edit profile"
      subtitle="Other travellers see this on your profile"
      icon={<PencilIcon size={18} />}
      width={560}
      footer={
        <>
          <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
          <SubmitButton
            form={FORM_ID}
            loading={save.isPending}
            style={{ width: "auto", padding: "0 24px" }}
          >
            Save changes
          </SubmitButton>
        </>
      }
    >
      {open ? (
        <>
          <AvatarPicker profile={profile} />
          <form id={FORM_ID} noValidate className={styles.form} onSubmit={handleSubmit(onSubmit)}>
            {formError ? <FormAlert>{formError}</FormAlert> : null}
            <div className={styles.formPair}>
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
              >
                <input
                  id="ep-username"
                  className={inputClassName}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-invalid={!!errors.username}
                  aria-describedby={
                    errors.username
                      ? describedBy("ep-username", errors.username.message)
                      : "ep-link"
                  }
                  {...register("username")}
                />
              </Field>
            </div>
            <div className={styles.linkRow}>
              <span id="ep-link" className={styles.linkText}>
                Your profile link: <b>{link}</b>
              </span>
              <button type="button" className={styles.linkCopy} onClick={copy} aria-live="polite">
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <Field
              id="ep-location"
              label={
                <>
                  Home town <span className={styles.optional}>optional</span>
                </>
              }
              error={errors.location?.message}
            >
              <input
                id="ep-location"
                className={inputClassName}
                placeholder="Kuala Lumpur, Malaysia"
                aria-invalid={!!errors.location}
                aria-describedby={describedBy("ep-location", errors.location?.message)}
                {...register("location")}
              />
            </Field>
            <div className={styles.bioField}>
              <div className={styles.bioLabelRow}>
                <label htmlFor="ep-bio" className={styles.bioLabel}>
                  Bio <span className={styles.optional}>optional</span>
                </label>
                <span
                  id="ep-bio-count"
                  className={styles.counter}
                  data-over={bio.length > BIO_MAX || undefined}
                  aria-live="polite"
                >
                  {bio.length} / {BIO_MAX}
                </span>
              </div>
              <textarea
                id="ep-bio"
                className={styles.textarea}
                rows={3}
                placeholder="What kind of trips do you like?"
                aria-invalid={!!errors.bio}
                aria-describedby={errors.bio ? "ep-bio-error ep-bio-count" : "ep-bio-count"}
                {...register("bio")}
              />
              {errors.bio ? (
                <span id="ep-bio-error" className={styles.bioError}>
                  {errors.bio.message}
                </span>
              ) : null}
            </div>
          </form>
        </>
      ) : null}
    </Dialog>
  );
}
