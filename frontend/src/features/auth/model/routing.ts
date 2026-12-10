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

/**
 * Only a plain path on this site may be a redirect target. Browsers drop tabs and line breaks
 * from a URL, read "\" as "/" and resolve "." and ".." (also written %2e), so anything with
 * those is refused instead of repaired. Keep in step with safe_next in the API's oauth.py.
 */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || /[\u0000-\u0020\u007f\\]/.test(next)) return null;
  const path = next.split(/[?#]/, 1)[0];
  if (path.includes("//")) return null;
  const dots = path.split("/").some((part) => /^(\.|%2e){1,2}$/i.test(part));
  return dots ? null : next;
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
