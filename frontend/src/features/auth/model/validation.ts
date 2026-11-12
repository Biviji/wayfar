/**
 * Form rules for sign-up, log-in and password reset.
 * They mirror backend/app/modules/auth/schemas.py word for word, so people see the same
 * message whether the browser or the server catches the problem.
 */
import { z } from "zod";

export const MESSAGES = {
  email: "Enter a full email address, like name@example.com",
  password: "Use at least 8 characters, including a number",
  passwordTooLong: "Use 128 characters or fewer",
  passwordRequired: "Enter your password",
  name: "Enter your full name",
  nameTooLong: "Use 100 characters or fewer",
  nameLetters: "Enter your name using letters",
  nameChars: "Use only letters, spaces, hyphens and apostrophes",
  terms: "Please agree to the Terms of use to continue",
  code: "Enter the 6-digit code from the email",
  confirmRequired: "Repeat your new password",
  confirmMismatch: "Passwords don't match",
} as const;

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

export const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .refine((v) => v.length <= 320 && EMAIL_RE.test(v), MESSAGES.email);

export const newPasswordField = z
  .string()
  .refine((v) => v.length >= 8 && /\d/.test(v), MESSAGES.password)
  .refine((v) => v.length <= 128, MESSAGES.passwordTooLong);

/** Same rule as the server: letters in any alphabet (with accents and marks), spaces, . ' ’ - */
export const NAME_CHARS = /^[\p{L}\p{M} .'’-]+$/u;

export const nameField = z
  .string()
  .transform((v) => v.trim().replace(/\s+/g, " "))
  .refine((v) => v.length >= 2, MESSAGES.name)
  .refine((v) => v.length <= 100, MESSAGES.nameTooLong)
  .refine((v) => v.length < 2 || /\p{L}/u.test(v), MESSAGES.nameLetters)
  .refine((v) => !/\p{L}/u.test(v) || NAME_CHARS.test(v), MESSAGES.nameChars);

export const registerSchema = z.object({
  name: nameField,
  email: emailField,
  password: newPasswordField,
  acceptTerms: z.boolean().refine((v) => v, MESSAGES.terms),
  marketing: z.boolean(),
});
export type RegisterValues = z.input<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, MESSAGES.passwordRequired).max(128, MESSAGES.passwordTooLong),
  remember: z.boolean(),
});
export type LoginValues = z.input<typeof loginSchema>;

export const codeSchema = z.object({
  code: z
    .string()
    .transform((v) => v.replace(/\s+/g, ""))
    .refine((v) => /^\d{6}$/.test(v), MESSAGES.code),
});
export type CodeValues = z.input<typeof codeSchema>;

export const forgotSchema = z.object({ email: emailField });
export type ForgotValues = z.input<typeof forgotSchema>;

export const resetSchema = z
  .object({
    password: newPasswordField,
    confirm: z.string().min(1, MESSAGES.confirmRequired),
  })
  .refine((v) => !v.confirm || v.confirm === v.password, {
    path: ["confirm"],
    message: MESSAGES.confirmMismatch,
  });
export type ResetValues = z.input<typeof resetSchema>;

/* ---------------- password strength (the 4-bar meter) ---------------- */

export type StrengthTone = "weak" | "fair" | "good";

export interface Strength {
  /** Bars filled, 1–4. */
  bars: 1 | 2 | 3 | 4;
  label: "Too weak" | "Fair" | "Good" | "Strong";
  tone: StrengthTone;
}

/** null while the field is empty. A password that fails the rules is always "Too weak". */
export function passwordStrength(password: string): Strength | null {
  if (!password) return null;
  if (!newPasswordField.safeParse(password).success) {
    return { bars: 1, label: "Too weak", tone: "weak" };
  }
  const variety =
    Number(/[a-z]/.test(password) && /[A-Z]/.test(password)) +
    Number(/[^A-Za-z0-9]/.test(password));
  const long = password.length >= 12;
  if (long && variety >= 1) return { bars: 4, label: "Strong", tone: "good" };
  if (long || variety >= 1) return { bars: 3, label: "Good", tone: "good" };
  return { bars: 2, label: "Fair", tone: "fair" };
}

/** Live checklist on the "Set a new password" screen. */
export function passwordChecklist(password: string, confirm: string) {
  return [
    { label: "At least 8 characters", met: password.length >= 8 },
    { label: "Contains a number", met: /\d/.test(password) },
    { label: "Passwords match", met: confirm.length > 0 && confirm === password },
  ];
}
