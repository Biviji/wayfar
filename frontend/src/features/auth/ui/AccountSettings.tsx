"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ApiError } from "@/shared/api/client";
import { useIsClient } from "@/shared/lib/hooks";
import { toast } from "@/shared/lib/toast";
import { Dialog } from "@/shared/ui/Dialog";
import {
  describedBy,
  Field,
  inputClassName,
  PasswordInput,
  SecondaryButton,
  SubmitButton,
} from "@/shared/ui/form";
import { AlertIcon, LockIcon } from "@/shared/ui/icons";
import {
  useChangePassword,
  useDeleteAccount,
  useLogout,
  useMe,
  useUpdateAccount,
} from "../api/auth";
import { MESSAGES, newPasswordField } from "../model/validation";

const row: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 16,
  padding: "14px 0",
};
const rowText: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 2,
  minWidth: 0,
};
const title: React.CSSProperties = { fontSize: 14, fontWeight: 500, color: "var(--ink)" };
const hint: React.CSSProperties = { fontSize: 12, color: "var(--text-muted)" };
const smallButton: React.CSSProperties = {
  height: 34,
  padding: "0 16px",
  borderRadius: 999,
  border: "1px solid var(--border-strong)",
  background: "var(--surface)",
  font: "600 13px var(--font-inter), Inter, system-ui, sans-serif",
  color: "var(--ink)",
  cursor: "pointer",
  whiteSpace: "nowrap",
};

function Row({
  label,
  text,
  children,
  danger,
}: {
  label: string;
  text: string;
  children: ReactNode;
  danger?: boolean;
}) {
  return (
    <div style={row}>
      <div style={rowText}>
        <span style={{ ...title, color: danger ? "var(--status-denied-text)" : title.color }}>
          {label}
        </span>
        <span style={hint}>{text}</span>
      </div>
      {children}
    </div>
  );
}

/** Settings → Login & security: change password, delete account. */
export function SecuritySettings() {
  const [changing, setChanging] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const me = useMe();
  // an account that only signs in with Google has no password yet (it can set one)
  const hasPassword = me.data?.has_password ?? true;
  const google = me.data?.sign_in_with.includes("google") ?? false;
  return (
    <div>
      {google ? (
        <>
          <Row label="Google" text={`You can sign in with Google (${me.data?.email ?? ""})`}>
            <span style={{ fontSize: 12, fontWeight: 600, color: "var(--status-free-text)" }}>
              Connected
            </span>
          </Row>
          <div style={{ borderTop: "1px solid var(--border)" }} />
        </>
      ) : null}
      <Row
        label="Password"
        text={
          hasPassword
            ? "Changing it logs you out on every other device"
            : "You sign in with Google. Set a password to log in with your email too"
        }
      >
        <button type="button" style={smallButton} onClick={() => setChanging(true)}>
          {hasPassword ? "Change" : "Set password"}
        </button>
      </Row>
      <div style={{ borderTop: "1px solid var(--border)" }} />
      <Row
        label="Delete account"
        text="Permanently remove your profile, trips and saved list"
        danger
      >
        <button
          type="button"
          style={{
            ...smallButton,
            borderColor: "var(--status-denied-text)",
            color: "var(--status-denied-text)",
          }}
          onClick={() => setDeleting(true)}
        >
          Delete
        </button>
      </Row>
      <ChangePasswordDialog
        open={changing}
        onClose={() => setChanging(false)}
        hasPassword={hasPassword}
      />
      <DeleteAccountDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        hasPassword={hasPassword}
      />
    </div>
  );
}

/** Settings → Privacy: marketing emails (the only one stored so far) and what's never shared. */
export function PrivacySettings({ cookieAction }: { cookieAction?: ReactNode }) {
  const hydrated = useIsClient();
  const meQuery = useMe();
  const me = { data: hydrated ? meQuery.data : undefined };
  const update = useUpdateAccount();
  const on = !!me.data?.marketing_opt_in;
  return (
    <div>
      <Row label="Marketing emails" text="Trip tips and product news. Off unless you turn it on">
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Marketing emails"
          disabled={!me.data || update.isPending}
          onClick={() =>
            update.mutate(
              { marketing_opt_in: !on },
              {
                onSuccess: (u) =>
                  toast(u.marketing_opt_in ? "Marketing emails on" : "Marketing emails off"),
                onError: (e) => toast(e.message),
              },
            )
          }
          style={{
            width: 40,
            height: 24,
            padding: 2,
            borderRadius: 999,
            border: 0,
            background: on ? "var(--accent)" : "var(--border-strong)",
            display: "flex",
            justifyContent: on ? "flex-end" : "flex-start",
            cursor: "pointer",
            transition: "background-color 0.15s ease",
          }}
        >
          <span
            style={{ width: 20, height: 20, borderRadius: "50%", background: "var(--surface)" }}
          />
        </button>
      </Row>
      {cookieAction ? (
        <>
          <div style={{ borderTop: "1px solid var(--border)" }} />
          <Row label="Cookie preferences" text="Necessary only, or allow preferences and analytics">
            {cookieAction}
          </Row>
        </>
      ) : null}
      <div style={{ borderTop: "1px solid var(--border)" }} />
      <Row
        label="Documents & bookings"
        text="Passport, visas and documents are never shown to anyone"
      >
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 13,
            fontWeight: 600,
            color: "var(--ink)",
          }}
        >
          <LockIcon size={14} /> Never shared
        </span>
      </Row>
    </div>
  );
}

/** "Log out" in the settings menu. */
export function LogoutButton({ style }: { style?: React.CSSProperties }) {
  const logout = useLogout();
  const router = useRouter();
  return (
    <button
      type="button"
      style={style}
      disabled={logout.isPending}
      onClick={() =>
        logout.mutate(undefined, {
          onSettled: () => {
            toast("You're logged out", { afterNavigation: true });
            router.push("/login");
          },
        })
      }
    >
      Log out
    </button>
  );
}

const passwordSchema = z
  .object({
    current: z.string().min(1, MESSAGES.passwordRequired),
    next: newPasswordField,
  })
  .refine((v) => v.current !== v.next, {
    path: ["next"],
    message: "Choose a password you haven't used here",
  });

function ChangePasswordDialog({
  open,
  onClose,
  hasPassword,
}: {
  open: boolean;
  onClose: () => void;
  hasPassword: boolean;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={hasPassword ? "Change password" : "Set a password"}
      subtitle={
        hasPassword
          ? "You'll stay logged in here; other devices are logged out."
          : "Then you can log in with your email and this password, as well as with Google."
      }
      icon={<LockIcon size={18} />}
      width={460}
    >
      {open ? <ChangePasswordForm onDone={onClose} hasPassword={hasPassword} /> : null}
    </Dialog>
  );
}

/** Setting a first password (Google-only account): there's no current one to type. */
const firstPasswordSchema = z.object({ current: z.string(), next: newPasswordField });

function ChangePasswordForm({ onDone, hasPassword }: { onDone: () => void; hasPassword: boolean }) {
  const change = useChangePassword();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<z.input<typeof passwordSchema>>({
    resolver: zodResolver(hasPassword ? passwordSchema : firstPasswordSchema),
    defaultValues: { current: "", next: "" },
  });

  const onSubmit = handleSubmit((v) =>
    change.mutate(
      { current_password: v.current, new_password: v.next },
      {
        onSuccess: () => {
          toast(hasPassword ? "Password changed" : "Password set");
          onDone();
        },
        onError: (error) => {
          const fields = error instanceof ApiError ? error.fieldErrors : {};
          if (fields.current_password)
            setError("current", { message: fields.current_password }, { shouldFocus: true });
          else if (fields.new_password)
            setError("next", { message: fields.new_password }, { shouldFocus: true });
          else setError("current", { message: error.message });
        },
      },
    ),
  );

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      style={{ display: "flex", flexDirection: "column", gap: 16 }}
    >
      {hasPassword ? (
        <Field id="cp-current" label="Current password" error={errors.current?.message}>
          <PasswordInput
            id="cp-current"
            autoComplete="current-password"
            data-autofocus
            aria-invalid={!!errors.current}
            aria-describedby={describedBy("cp-current", errors.current?.message)}
            {...register("current")}
          />
        </Field>
      ) : null}
      <Field
        id="cp-next"
        label="New password"
        error={errors.next?.message}
        hint={MESSAGES.password}
      >
        <PasswordInput
          id="cp-next"
          autoComplete="new-password"
          aria-invalid={!!errors.next}
          aria-describedby={describedBy("cp-next", errors.next?.message, true)}
          {...register("next")}
        />
      </Field>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
        <SecondaryButton onClick={onDone}>Cancel</SecondaryButton>
        <SubmitButton loading={change.isPending} style={{ width: "auto", padding: "0 24px" }}>
          {hasPassword ? "Change password" : "Set password"}
        </SubmitButton>
      </div>
    </form>
  );
}

function DeleteAccountDialog({
  open,
  onClose,
  hasPassword,
}: {
  open: boolean;
  onClose: () => void;
  hasPassword: boolean;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Delete your account?"
      subtitle="Your profile, trips, saved list and followers are removed for good. This can't be undone."
      icon={<AlertIcon size={18} />}
      width={480}
    >
      {open ? <DeleteAccountForm onCancel={onClose} hasPassword={hasPassword} /> : null}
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
    <form
      noValidate
      onSubmit={onSubmit}
      style={{ display: "flex", flexDirection: "column", gap: 16 }}
    >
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
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
        <SecondaryButton onClick={onCancel}>Cancel</SecondaryButton>
        <button
          type="submit"
          disabled={remove.isPending}
          style={{
            height: 44,
            padding: "0 22px",
            borderRadius: 999,
            border: 0,
            background: "var(--status-denied-text)",
            color: "#fff",
            font: "600 13px var(--font-inter), Inter, system-ui, sans-serif",
            cursor: "pointer",
          }}
        >
          {remove.isPending ? "Deleting…" : "Delete my account"}
        </button>
      </div>
    </form>
  );
}
