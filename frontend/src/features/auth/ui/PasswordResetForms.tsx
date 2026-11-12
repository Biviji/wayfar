"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { ApiError } from "@/shared/api/client";
import { useIsClient, useSecondsUntil, useStoredString, writeStored } from "@/shared/lib/hooks";
import { toast } from "@/shared/lib/toast";
import {
  describedBy,
  Field,
  FormAlert,
  inputClassName,
  PasswordInput,
  SubmitButton,
} from "@/shared/ui/form";
import { CardHeading, CardIcon, FormCard, InfoCard, NoteBox } from "@/shared/ui/FormCard";
import { useForgotPassword, useResetInfo, useResetPassword } from "../api/auth";
import { applyServerErrors, fixSummary } from "@/shared/lib/formErrors";
import { nextStepPath } from "../model/routing";
import {
  forgotSchema,
  passwordChecklist,
  passwordStrength,
  resetSchema,
  type ForgotValues,
  type ResetValues,
} from "../model/validation";
import { DevInboxHint, InfoIcon, LockIcon, MailIcon, StrengthMeter } from "./parts";

/** Remembers which email the reset link went to, for the "Check your inbox" screen. */
const RESET_KEY = "wf_reset_request";
interface ResetRequest {
  email: string;
  /** epoch ms when another link may be requested */
  nextAt: number;
}
function saveRequest(email: string, retryAfterSeconds: number) {
  const value: ResetRequest = { email, nextAt: Date.now() + retryAfterSeconds * 1000 };
  writeStored("session", RESET_KEY, JSON.stringify(value));
}
function parseRequest(raw: string | null): ResetRequest | null {
  try {
    const v = raw ? (JSON.parse(raw) as Partial<ResetRequest>) : null;
    return v?.email && typeof v.nextAt === "number" ? { email: v.email, nextAt: v.nextAt } : null;
  } catch {
    return null;
  }
}
function useResetRequest() {
  const raw = useStoredString("session", RESET_KEY);
  return useMemo(() => parseRequest(raw), [raw]);
}

const backLink = {
  alignSelf: "center",
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  fontSize: 12,
  fontWeight: 600,
  color: "var(--text)",
} as const;

const pillLink = {
  height: 44,
  borderRadius: 999,
  background: "var(--accent)",
  color: "#fff",
  fontSize: 13,
  fontWeight: 600,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
} as const;

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/* ---------------- Forgot your password? ---------------- */

export function ForgotPasswordForm() {
  const router = useRouter();
  const forgot = useForgotPassword();
  const [serverAlert, setServerAlert] = useState<string | null>(null);
  const { register, handleSubmit, setError, setValue, formState } = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    mode: "onTouched",
    defaultValues: { email: "" },
  });
  const error = formState.errors.email?.message;

  // "Use a different email" comes back here: start from the email used last time.
  const lastRequest = useResetRequest();
  useEffect(() => {
    if (lastRequest) setValue("email", lastRequest.email);
  }, [lastRequest, setValue]);

  const onSubmit = handleSubmit(async (values) => {
    setServerAlert(null);
    const { email } = forgotSchema.parse(values);
    try {
      const res = await forgot.mutateAsync({ email });
      saveRequest(email, res.retry_after);
      router.push("/check-email");
    } catch (e) {
      setServerAlert(applyServerErrors(e, setError, { email: "email" }));
    }
  });

  return (
    <FormCard maxWidth={400} onSubmit={onSubmit} aria-labelledby="fp-title">
      <CardIcon shape="square">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="8" cy="15" r="4" />
          <path d="m10.8 12.2 9.2-9.2M17 6l3 3M14 9l2 2" />
        </svg>
      </CardIcon>
      <CardHeading
        title={<span id="fp-title">Forgot your password?</span>}
        alert={serverAlert ? <FormAlert>{serverAlert}</FormAlert> : null}
      >
        Enter the email you signed up with. We&apos;ll send you a link to set a new password.
      </CardHeading>
      <Field id="fp-email" label="Email" icon={<MailIcon />} error={error}>
        <input
          id="fp-email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          className={inputClassName}
          aria-invalid={!!error}
          aria-describedby={describedBy("fp-email", error)}
          {...register("email")}
        />
      </Field>
      <SubmitButton loading={forgot.isPending}>Send reset link</SubmitButton>
      <NoteBox tone="blue" icon={<InfoIcon />}>
        Signed up with Google or Apple? You don&apos;t have a Wayfar password. Log in with that
        account instead.
      </NoteBox>
      <Link href="/login" style={backLink}>
        <svg
          aria-hidden="true"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M19 12H5M11 18l-6-6 6-6" />
        </svg>
        <span>Back to log in</span>
      </Link>
    </FormCard>
  );
}

/* ---------------- Check your inbox ---------------- */

export function CheckEmailCard() {
  const router = useRouter();
  const forgot = useForgotPassword();
  const isClient = useIsClient();
  const request = useResetRequest();
  const left = useSecondsUntil(request?.nextAt);

  // Nothing requested in this tab (e.g. opened directly): start from the form.
  useEffect(() => {
    if (isClient && !request) router.replace("/forgot-password");
  }, [isClient, request, router]);

  async function onResend() {
    if (!request) return;
    try {
      const res = await forgot.mutateAsync({ email: request.email });
      saveRequest(request.email, res.retry_after);
      toast("We sent a new link");
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
    }
  }

  if (!request) return <div aria-busy="true" style={{ minHeight: 420 }} />;

  // In development there is no mail server: emails land in the dev inbox.
  const inboxHref = process.env.NODE_ENV === "development" ? "/dev/mail" : "mailto:";

  return (
    <InfoCard maxWidth={400}>
      <CardIcon tone="success">
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </svg>
      </CardIcon>
      {/* Worded so it doesn't reveal whether an account exists for this email. */}
      <CardHeading title="Check your inbox">
        If <span style={{ fontWeight: 600, color: "var(--ink)" }}>{request.email}</span> has a
        Wayfar account, we sent it a reset link. It expires in 30 minutes.
      </CardHeading>
      <a href={inboxHref} style={pillLink}>
        Open email app
      </a>
      <DevInboxHint what="the reset link" />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          padding: "12px 14px",
          background: "var(--bg)",
          borderRadius: 8,
          fontSize: 12,
        }}
      >
        <span style={{ fontWeight: 600 }}>Didn&apos;t get it?</span>
        <span style={{ color: "var(--text)", lineHeight: 1.5 }}>
          Check your spam folder, or make sure you used the email you signed up with.
        </span>
        <span
          aria-live="polite"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontWeight: 600,
            color: left > 0 ? "var(--text-muted)" : "var(--accent)",
          }}
        >
          <svg
            aria-hidden="true"
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ flexShrink: 0 }}
          >
            <path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4" />
          </svg>
          {left > 0 ? (
            `Resend in ${mmss(left)}`
          ) : (
            <button
              type="button"
              onClick={onResend}
              disabled={forgot.isPending}
              style={{
                border: 0,
                padding: 0,
                background: "none",
                font: "inherit",
                color: "inherit",
                cursor: "pointer",
              }}
            >
              {forgot.isPending ? "Sending…" : "Resend link"}
            </button>
          )}
        </span>
      </div>
      <Link href="/forgot-password" style={backLink}>
        <svg
          aria-hidden="true"
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ flexShrink: 0 }}
        >
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
        </svg>
        <span>Use a different email</span>
      </Link>
    </InfoCard>
  );
}

/* ---------------- Set a new password ---------------- */

export function ResetPasswordForm() {
  const router = useRouter();
  const token = useSearchParams().get("token");
  const info = useResetInfo(token);
  const reset = useResetPassword();
  const [serverAlert, setServerAlert] = useState<string | null>(null);

  const { register, handleSubmit, setError, control, formState } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: { password: "", confirm: "" },
  });
  const { errors } = formState;
  const [password, confirm] = useWatch({ control, name: ["password", "confirm"] });

  const onSubmit = handleSubmit(async (values) => {
    setServerAlert(null);
    try {
      const user = await reset.mutateAsync({
        token: token!,
        password: resetSchema.parse(values).password,
      });
      writeStored("session", RESET_KEY, null);
      toast("Password updated", { afterNavigation: true });
      router.replace(nextStepPath(user.onboarding));
    } catch (e) {
      setServerAlert(applyServerErrors(e, setError, { password: "password" }));
    }
  });

  if (!token || info.isError) {
    return (
      <InfoCard maxWidth={400}>
        <CardIcon tone="warning">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
        </CardIcon>
        <CardHeading title="This link has expired">
          {info.error instanceof ApiError && info.error.type !== "reset_link_invalid"
            ? info.error.message
            : "Reset links work once and expire after 30 minutes. Ask for a new one and use the latest email."}
        </CardHeading>
        <Link href="/forgot-password" style={pillLink}>
          Send a new link
        </Link>
      </InfoCard>
    );
  }
  if (info.isPending) {
    return <div aria-busy="true" aria-label="Checking your link" style={{ minHeight: 420 }} />;
  }

  const errorCount = Object.keys(errors).length;
  const alert =
    serverAlert ?? (formState.submitCount > 0 && errorCount > 0 ? fixSummary(errorCount) : null);
  const checklist = passwordChecklist(password, confirm);

  return (
    <FormCard maxWidth={400} onSubmit={onSubmit} aria-labelledby="np-title">
      <CardIcon shape="square">
        <LockIcon />
      </CardIcon>
      <CardHeading
        title={<span id="np-title">Set a new password</span>}
        alert={alert ? <FormAlert>{alert}</FormAlert> : null}
      >
        For {info.data.email}. You&apos;ll stay logged in on this device.
      </CardHeading>
      {/* lets password managers save the new password against the right account */}
      <input type="email" autoComplete="username" value={info.data.email} readOnly hidden />
      <Field
        id="np-1"
        label="New password"
        icon={<LockIcon />}
        error={errors.password?.message}
        below={<StrengthMeter strength={passwordStrength(password)} />}
      >
        <PasswordInput
          id="np-1"
          autoComplete="new-password"
          placeholder="Create a new password"
          aria-invalid={!!errors.password}
          aria-describedby={describedBy("np-1", errors.password?.message) ?? "np-rules"}
          {...register("password")}
        />
      </Field>
      <Field
        id="np-2"
        label="Confirm new password"
        icon={<LockIcon />}
        error={errors.confirm?.message}
      >
        <PasswordInput
          id="np-2"
          autoComplete="new-password"
          placeholder="Repeat the new password"
          aria-invalid={!!errors.confirm}
          aria-describedby={describedBy("np-2", errors.confirm?.message)}
          {...register("confirm")}
        />
      </Field>
      <ul
        id="np-rules"
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 6,
          fontSize: 12,
          listStyle: "none",
          margin: 0,
          padding: 0,
        }}
      >
        {checklist.map((item) => (
          <li
            key={item.label}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              color: item.met ? "var(--status-free-text)" : "var(--text-muted)",
            }}
          >
            <svg
              aria-hidden="true"
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ flexShrink: 0 }}
            >
              {item.met ? <path d="m5 12 5 5 9-10" /> : <circle cx="12" cy="12" r="6" />}
            </svg>
            <span>
              {item.label}
              <span className="sr-only">{item.met ? " (done)" : " (not yet)"}</span>
            </span>
          </li>
        ))}
      </ul>
      <SubmitButton loading={reset.isPending}>Save new password</SubmitButton>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          fontSize: 12,
          color: "var(--text)",
        }}
      >
        <svg
          aria-hidden="true"
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ flexShrink: 0 }}
        >
          <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />
        </svg>
        <span>You&apos;ll be logged out of other devices.</span>
      </div>
    </FormCard>
  );
}
