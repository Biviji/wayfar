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
