"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { ApiError } from "@/shared/api/client";
import { useSecondsUntil } from "@/shared/lib/hooks";
import { toast } from "@/shared/lib/toast";
import { FieldError, FormAlert, SubmitButton } from "@/shared/ui/form";
import { CardHeading, CardIcon, FormCard, NoteBox, StepIndicator } from "@/shared/ui/FormCard";
import { useLogout, useMe, useResendCode, useResendStatus, useVerifyEmail } from "../api/auth";
import { applyServerErrors } from "@/shared/lib/formErrors";
import { nextStepPath } from "../model/routing";
import { codeSchema, type CodeValues } from "../model/validation";
import { CodeInput, DevInboxHint, InfoIcon } from "./parts";

const linkButton = {
  border: 0,
  padding: 0,
  background: "none",
  font: "600 12px var(--font-inter), Inter, system-ui, sans-serif",
  color: "var(--accent)",
  cursor: "pointer",
} as const;

/** Epoch ms `seconds` from now (kept outside components: reading the clock isn't render-safe). */
const deadlineIn = (seconds: number) => Date.now() + seconds * 1000;

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Step 2 of 3: the 6-digit code from the email. */
export function VerifyEmailForm() {
  const router = useRouter();
  const me = useMe();
  const user = me.data;
  const verify = useVerifyEmail();
  const resend = useResendCode();
  const logout = useLogout();
  const status = useResendStatus(!!user && !user.email_verified);
  // Resend countdown: from the server's answer, or from the last resend in this tab.
  const [resendAt, setResendAt] = useState<number | null>(null);
  const left = useSecondsUntil(
    resendAt ?? (status.data ? status.dataUpdatedAt + status.data.retry_after * 1000 : null),
  );
  const [serverAlert, setServerAlert] = useState<string | null>(null);

  const { handleSubmit, setError, control, formState, setValue } = useForm<CodeValues>({
    resolver: zodResolver(codeSchema),
    mode: "onSubmit",
    reValidateMode: "onSubmit",
    defaultValues: { code: "" },
  });
  const codeError = formState.errors.code?.message;

  // Only for someone who just signed up and hasn't verified yet.
  useEffect(() => {
    if (me.isPending || verify.isPending || verify.isSuccess) return;
    if (!user) router.replace("/login?next=/verify-email");
    else if (user.onboarding !== "verify_email") router.replace(nextStepPath(user.onboarding));
  }, [me.isPending, user, verify.isPending, verify.isSuccess, router]);

  const onSubmit = handleSubmit(async (values) => {
    setServerAlert(null);
    try {
      const updated = await verify.mutateAsync(codeSchema.parse(values));
      toast("Email verified", { afterNavigation: true });
      router.push(nextStepPath(updated.onboarding));
    } catch (error) {
      setValue("code", "");
      setServerAlert(applyServerErrors(error, setError, { code: "code" }));
    }
  });

  async function onResend() {
    setServerAlert(null);
    try {
      const res = await resend.mutateAsync();
      setResendAt(deadlineIn(res.retry_after));
      setValue("code", "");
      toast(`We sent a new code to ${user?.email}`);
    } catch (error) {
      if (error instanceof ApiError && error.retryAfter) setResendAt(deadlineIn(error.retryAfter));
      else
        setServerAlert(
          error instanceof ApiError ? error.message : "Something went wrong. Try again.",
        );
    }
  }

  async function onChangeEmail() {
    await logout.mutateAsync().catch(() => undefined);
    router.push("/register");
  }

  if (!user || user.onboarding !== "verify_email") {
    return <div aria-busy="true" style={{ minHeight: 420 }} />;
  }

  return (
    <FormCard maxWidth={420} gap={22} onSubmit={onSubmit} aria-labelledby="verify-title">
      <CardIcon>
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
      <CardHeading
        step={<StepIndicator step={2} total={3} label="Verify email" />}
        title={<span id="verify-title">Verify your email</span>}
        alert={serverAlert ? <FormAlert>{serverAlert}</FormAlert> : null}
      >
        Enter the 6-digit code we sent to{" "}
        <span style={{ fontWeight: 600, color: "var(--ink)" }}>{user.email}</span>.
      </CardHeading>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <label htmlFor="verify-code" className="sr-only">
          6-digit code
        </label>
        <Controller
          control={control}
          name="code"
          render={({ field }) => (
            <CodeInput
              id="verify-code"
              ref={field.ref}
              value={field.value}
              onBlur={field.onBlur}
              invalid={!!codeError}
              aria-invalid={!!codeError}
              aria-describedby={codeError ? "verify-code-error" : undefined}
              autoFocus
              onChange={(v) => {
                field.onChange(v);
                if (v.length === 6 && !verify.isPending) void onSubmit();
              }}
            />
          )}
        />
        {codeError ? <FieldError id="verify-code-error">{codeError}</FieldError> : null}
      </div>

      <SubmitButton loading={verify.isPending}>Verify and continue</SubmitButton>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          justifyContent: "space-between",
          fontSize: 12,
        }}
      >
        <span style={{ color: "var(--text)" }} aria-live="polite">
          Didn&apos;t get it?{" "}
          {left > 0 ? (
            <span style={{ fontWeight: 600, color: "var(--text-muted)" }}>
              Resend in {mmss(left)}
            </span>
          ) : (
            <button type="button" style={linkButton} onClick={onResend} disabled={resend.isPending}>
              {resend.isPending ? "Sending…" : "Resend code"}
            </button>
          )}
        </span>
        <button
          type="button"
          style={{ ...linkButton, color: "var(--text)" }}
          onClick={onChangeEmail}
        >
          Change email
        </button>
      </div>

      <DevInboxHint what="the code" />
      <NoteBox icon={<InfoIcon />}>
        The code expires in 10 minutes. Check your spam folder if it isn&apos;t in your inbox.
      </NoteBox>
    </FormCard>
  );
}
