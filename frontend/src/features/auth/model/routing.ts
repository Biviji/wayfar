import type { Onboarding } from "../api/auth";

/** Where to send someone who is logged in, based on the sign-up step they are on. */
export function nextStepPath(step: Onboarding): string {
  switch (step) {
    case "verify_email":
      return "/verify-email";
    case "travel_profile":
      return "/register/travel-profile";
    default:
      return "/trips";
  }
}

/** Only allow same-site paths as redirect targets (no "//evil.com", no "https://…"). */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\"))
    return null;
  return next;
}

const AFTER_SIGNUP = "wayfar.after-signup";

/** Where to land once sign-up is finished (e.g. back on the invite that brought them). */
export function rememberAfterSignup(path: string) {
  try {
    sessionStorage.setItem(AFTER_SIGNUP, path);
  } catch {
    /* storage blocked: they land on the default page */
  }
}

/** The remembered page (once), if it is a same-site path. */
export function takeAfterSignup(): string | null {
  try {
    const path = sessionStorage.getItem(AFTER_SIGNUP);
    sessionStorage.removeItem(AFTER_SIGNUP);
    return safeNext(path);
  } catch {
    return null;
  }
}
