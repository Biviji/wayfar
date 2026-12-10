"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import {
  Checkbox,
  describedBy,
  Field,
  FieldError,
  FormAlert,
  inputClassName,
  PasswordInput,
  SubmitButton,
} from "@/shared/ui/form";
import { CardHeading, FormCard, StepIndicator } from "@/shared/ui/FormCard";
import { useMe, useRegister } from "../api/auth";
import { ApiError } from "@/shared/api/client";
import { applyServerErrors } from "@/shared/lib/formErrors";
import { nextStepPath, takeAfterSignup } from "../model/routing";
import { passwordStrength, registerSchema, type RegisterValues } from "../model/validation";
import {
  ArrowRight,
  LockIcon,
  MailIcon,
  OrDivider,
  SocialButtons,
  StrengthMeter,
  UserIcon,
} from "./parts";

const strongLink = { fontWeight: 600, color: "var(--accent)" } as const;
const linkStyle = { fontWeight: 500, color: "var(--text)" } as const;

/** Step 1 of 3: name, email, password, terms. Nothing is sent until every field is valid. */
export function RegisterForm() {
  const router = useRouter();
  const me = useMe();
  const signUp = useRegister();
  const [serverAlert, setServerAlert] = useState<string | null>(null);
  // an invite link sends the invited address along (?email=), so the account matches it
  const invited = useSearchParams().get("email")?.trim().slice(0, 320) ?? "";

  const { register, handleSubmit, setError, control, formState } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: { name: "", email: invited, password: "", acceptTerms: false, marketing: false },
  });
  const { errors } = formState;
  const password = useWatch({ control, name: "password" });

  useEffect(() => {
    if (me.data && !signUp.isPending && !signUp.isSuccess)
      router.replace(nextStepPath(me.data.onboarding));
  }, [me.data, signUp.isPending, signUp.isSuccess, router]);

  const onSubmit = handleSubmit(async (values) => {
    setServerAlert(null);
    const data = registerSchema.parse(values);
    try {
      const user = await signUp.mutateAsync({
        name: data.name,
        email: data.email,
        password: data.password,
        accept_terms: data.acceptTerms,
        marketing: data.marketing,
      });
      // they may have started before: continue at the step where they stopped
      const done = user.onboarding === "done";
      router.push((done && takeAfterSignup()) || nextStepPath(user.onboarding));
    } catch (error) {
      setServerAlert(
        applyServerErrors(error, setError, {
          name: "name",
          email: "email",
          password: "password",
          accept_terms: "acceptTerms",
        }),
      );
    }
  });

  // gone as soon as they change the address: the server's message leaves the field then
  const emailTaken =
    errors.email?.type === "server" &&
    signUp.error instanceof ApiError &&
    signUp.error.type === "email_taken";

  return (
    <FormCard
      maxWidth={440}
      gap={22}
      padding="30px 28px"
      onSubmit={onSubmit}
      aria-labelledby="reg-title"
    >
      <CardHeading
        tight
        step={<StepIndicator step={1} total={3} label="Account" />}
        title={<span id="reg-title">Create your account</span>}
        alert={serverAlert ? <FormAlert>{serverAlert}</FormAlert> : null}
      >
        Start planning your next trip in a few minutes.
      </CardHeading>

      <SocialButtons verb="Sign up" />
      <OrDivider text="or sign up with email" />

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <Field id="reg-name" label="Full name" icon={<UserIcon />} error={errors.name?.message}>
          <input
            id="reg-name"
            type="text"
            autoComplete="name"
            placeholder="e.g. Viktoria Ivanova"
            className={inputClassName}
            aria-invalid={!!errors.name}
            aria-describedby={describedBy("reg-name", errors.name?.message)}
            {...register("name")}
          />
        </Field>

        <Field
          id="reg-email"
          label="Email"
          icon={<MailIcon />}
          error={errors.email?.message}
          below={
            emailTaken ? (
              <div style={{ fontSize: 12, color: "var(--text)" }}>
                <Link
                  href={`/login?email=${encodeURIComponent(signUp.variables?.email ?? "")}`}
                  style={strongLink}
                >
                  Log in
                </Link>{" "}
                to continue, or{" "}
                <Link href="/forgot-password" style={strongLink}>
                  reset your password
                </Link>
                .
              </div>
            ) : null
          }
        >
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            className={inputClassName}
            aria-invalid={!!errors.email}
            aria-describedby={describedBy("reg-email", errors.email?.message)}
            {...register("email")}
          />
        </Field>

        <Field
          id="reg-password"
          label="Password"
          icon={<LockIcon />}
          error={errors.password?.message}
          hint="At least 8 characters, with a number."
          below={<StrengthMeter strength={passwordStrength(password)} />}
        >
          <PasswordInput
            id="reg-password"
            autoComplete="new-password"
            placeholder="Create a password"
            aria-invalid={!!errors.password}
            aria-describedby={describedBy("reg-password", errors.password?.message, true)}
            {...register("password")}
          />
        </Field>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <Controller
            control={control}
            name="acceptTerms"
            render={({ field }) => (
              <Checkbox
                id="reg-terms"
                checked={field.value}
                onChange={(e) => field.onChange(e.target.checked)}
                onBlur={field.onBlur}
                ref={field.ref}
                aria-invalid={!!errors.acceptTerms}
                aria-describedby={errors.acceptTerms ? "reg-terms-error" : undefined}
              >
                I agree to the{" "}
                <Link href="/terms" target="_blank" style={linkStyle}>
                  Terms of use
                </Link>{" "}
                and have read the{" "}
                <Link href="/privacy" target="_blank" style={linkStyle}>
                  Privacy policy
                </Link>
                .
              </Checkbox>
            )}
          />
          {errors.acceptTerms?.message ? (
            <FieldError id="reg-terms-error">{errors.acceptTerms.message}</FieldError>
          ) : null}
        </div>

        <Controller
          control={control}
          name="marketing"
          render={({ field }) => (
            <Checkbox
              id="reg-marketing"
              checked={field.value}
              onChange={(e) => field.onChange(e.target.checked)}
              onBlur={field.onBlur}
              ref={field.ref}
            >
              Send me trip tips and product news by email (optional). You can unsubscribe any time.
            </Checkbox>
          )}
        />
      </div>

      <SubmitButton loading={signUp.isPending}>
        <span>Continue</span>
        <ArrowRight />
      </SubmitButton>

      <div style={{ textAlign: "center", fontSize: 12, color: "var(--text)" }}>
        Already have an account?{" "}
        <Link href="/login" style={{ fontWeight: 600, color: "var(--text)" }}>
          Log in
        </Link>
      </div>
    </FormCard>
  );
}
