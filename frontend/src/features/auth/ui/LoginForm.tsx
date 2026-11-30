"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { IS_DEMO } from "@/shared/config/demo";
import { toast } from "@/shared/lib/toast";
import {
  Checkbox,
  describedBy,
  Field,
  FormAlert,
  inputClassName,
  PasswordInput,
  SecondaryButton,
  SubmitButton,
} from "@/shared/ui/form";
import { CardHeading, FormCard } from "@/shared/ui/FormCard";
import { useLogin, useMe } from "../api/auth";
import { applyServerErrors, fixSummary } from "@/shared/lib/formErrors";
import { nextStepPath, safeNext } from "../model/routing";
import { loginSchema, type LoginValues } from "../model/validation";
import { LockIcon, MailIcon, OrDivider, SocialButtons, oauthErrorMessage } from "./parts";

/** The live demo's ready-made account (backend scripts/seed_demo.py, made afresh on each start). */
const DEMO_ACCOUNT = { email: "lena.weber@example.com", password: "Travel2026!" };

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const me = useMe();
  const login = useLogin();
  const [serverAlert, setServerAlert] = useState<string | null>(null);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: "onTouched",
    defaultValues:
      IS_DEMO && params.get("demo") === "1"
        ? { ...DEMO_ACCOUNT, remember: true }
        : { email: params.get("email") ?? "", password: "", remember: true },
  });
  const { register, handleSubmit, setError, control, formState } = form;
  const { errors } = formState;

  // Already logged in? Go straight on.
  useEffect(() => {
    if (me.data && !login.isPending && !login.isSuccess) {
      router.replace(
        me.data.onboarding === "done" ? (next ?? "/trips") : nextStepPath(me.data.onboarding),
      );
    }
  }, [me.data, login.isPending, login.isSuccess, next, router]);

  const onSubmit = handleSubmit(async (values) => {
    setServerAlert(null);
    try {
      const user = await login.mutateAsync(loginSchema.parse(values));
      toast(`Welcome back, ${user.name.split(" ")[0]}`, { afterNavigation: true });
      router.replace(
        user.onboarding === "done" ? (next ?? "/trips") : nextStepPath(user.onboarding),
      );
    } catch (error) {
      setServerAlert(applyServerErrors(error, setError, { email: "email", password: "password" }));
    }
  });

  const errorCount = Object.keys(errors).length;
  const alert =
    serverAlert ??
    (formState.submitCount > 0 && errorCount > 0 ? fixSummary(errorCount) : null) ??
    oauthErrorMessage(params.get("oauth_error"));

  return (
    <FormCard maxWidth={400} onSubmit={onSubmit} aria-labelledby="login-title">
      <CardHeading
        tight
        title={<span id="login-title">Welcome back</span>}
        alert={alert ? <FormAlert>{alert}</FormAlert> : null}
      >
        Log in to see your trips and documents.
      </CardHeading>

      <SocialButtons verb="Continue" next={next} />
      <OrDivider text="or log in with email" />

      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <Field id="login-email" label="Email" icon={<MailIcon />} error={errors.email?.message}>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            className={inputClassName}
            aria-invalid={!!errors.email}
            aria-describedby={describedBy("login-email", errors.email?.message)}
            {...register("email")}
          />
        </Field>
        <Field
          id="login-password"
          label="Password"
          labelAside={
            <Link
              href="/forgot-password"
              style={{ fontSize: 12, fontWeight: 500, color: "var(--text)" }}
            >
              Forgot password?
            </Link>
          }
          icon={<LockIcon />}
          error={errors.password?.message}
        >
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            placeholder="Enter your password"
            aria-invalid={!!errors.password}
            aria-describedby={describedBy("login-password", errors.password?.message)}
            {...register("password")}
          />
        </Field>
        <Controller
          control={control}
          name="remember"
          render={({ field }) => (
            <Checkbox
              id="login-remember"
              checked={field.value}
              onChange={(e) => field.onChange(e.target.checked)}
              onBlur={field.onBlur}
              ref={field.ref}
            >
              Keep me logged in
            </Checkbox>
          )}
        />
      </div>

      <SubmitButton loading={login.isPending}>Log in</SubmitButton>
      {IS_DEMO ? (
        <SecondaryButton
          disabled={login.isPending}
          onClick={() => {
            form.setValue("email", DEMO_ACCOUNT.email);
            form.setValue("password", DEMO_ACCOUNT.password);
            void onSubmit();
          }}
        >
          Log in as the demo traveller
        </SecondaryButton>
      ) : null}

      <div style={{ textAlign: "center", fontSize: 12, color: "var(--text)" }}>
        Don&apos;t have an account?{" "}
        <Link href="/register" style={{ fontWeight: 600, color: "var(--text)" }}>
          Sign up
        </Link>
      </div>
    </FormCard>
  );
}
