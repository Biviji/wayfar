"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ApiError } from "@/shared/api/client";
import { toast } from "@/shared/lib/toast";
import { Dialog } from "@/shared/ui/Dialog";
import {
  describedBy,
  Field,
  inputClassName,
  PasswordInput,
  SecondaryButton,
} from "@/shared/ui/form";
import { AlertIcon, DownloadIcon, HeartIcon, UsersIcon } from "@/shared/ui/icons";
import { ACCOUNT_EXPORT_URL, useAccountSummary, useDeleteAccount } from "../api/auth";
import { MESSAGES } from "../model/validation";
import styles from "./deleteAccount.module.css";

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * board DeleteAccount: what goes (with the account's own numbers), what stays with companions,
 * a last chance to download everything, then the password (or DELETE for a Google-only
 * account). The account is deleted right away.
 */
export function DeleteAccountDialog({
  open,
  onClose,
  hasPassword,
}: {
  open: boolean;
  onClose: () => void;
  hasPassword: boolean;
}) {
  const summary = useAccountSummary(open);
  const s = summary.data;
  const trips = s ? count(s.trips, "trip") : "trips";

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Delete your Wayfar account?"
      subtitle={`Your profile, ${trips}, saved lists and all uploaded documents are deleted right away. This can't be undone.`}
      icon={<AlertIcon size={18} />}
      tone="danger"
      width={500}
    >
      {open ? (
        <div className={styles.body}>
          {s && (s.shared_trips > 0 || s.followers > 0) ? (
            <ul className={styles.facts}>
              {s.shared_trips > 0 ? (
                <li>
                  <UsersIcon size={13} />
                  {s.shared_trips === 1
                    ? "Your shared trip stays with your companions, without your files."
                    : `Your ${s.shared_trips} shared trips stay with your companions, without your files.`}
                </li>
              ) : null}
              {s.followers > 0 ? (
                <li>
                  <HeartIcon size={13} />
                  Your {count(s.followers, "follower")} will no longer see your profile.
                </li>
              ) : null}
            </ul>
          ) : null}

          <div className={styles.download}>
            <div className={styles.downloadText}>
              <strong>Download your data</strong>
              <span>Trips, documents and lists as a ZIP</span>
            </div>
            <a className={styles.downloadButton} href={ACCOUNT_EXPORT_URL} download>
              <DownloadIcon size={13} />
              Download
            </a>
          </div>

          <DeleteAccountForm onCancel={onClose} hasPassword={hasPassword} />
        </div>
      ) : null}
    </Dialog>
  );
}

function DeleteAccountForm({
  onCancel,
  hasPassword,
}: {
  onCancel: () => void;
  hasPassword: boolean;
}) {
  const remove = useDeleteAccount();
  const router = useRouter();
  // with a password it's typed again; a Google-only account types DELETE instead
  const schema = hasPassword
    ? z.object({ password: z.string().min(1, MESSAGES.passwordRequired) })
    : z.object({
        password: z.string().refine((v) => v.trim().toUpperCase() === "DELETE", {
          message: "Type DELETE to confirm",
        }),
      });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<{ password: string }>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit((v) =>
    remove.mutate(
      { password: hasPassword ? v.password : "" },
      {
        onSuccess: () => {
          toast("Your account was deleted", { afterNavigation: true });
          router.push("/");
        },
        onError: (error) => {
          const message =
            error instanceof ApiError
              ? (error.fieldErrors.password ?? error.message)
              : "Try again.";
          setError("password", { message }, { shouldFocus: true });
        },
      },
    ),
  );

  return (
    <form noValidate onSubmit={onSubmit} className={styles.form}>
      <Field
        id="da-password"
        label={hasPassword ? "Enter your password to confirm" : "Type DELETE to confirm"}
        error={errors.password?.message}
      >
        {hasPassword ? (
          <PasswordInput
            id="da-password"
            autoComplete="current-password"
            data-autofocus
            aria-invalid={!!errors.password}
            aria-describedby={describedBy("da-password", errors.password?.message)}
            {...register("password")}
          />
        ) : (
          <input
            id="da-password"
            className={inputClassName}
            autoComplete="off"
            data-autofocus
            aria-invalid={!!errors.password}
            aria-describedby={describedBy("da-password", errors.password?.message)}
            {...register("password")}
          />
        )}
      </Field>
      <div className={styles.footer}>
        <SecondaryButton onClick={onCancel}>Cancel</SecondaryButton>
        <button type="submit" className={styles.delete} disabled={remove.isPending}>
          {remove.isPending ? "Deleting…" : "Delete account"}
        </button>
      </div>
    </form>
  );
}
