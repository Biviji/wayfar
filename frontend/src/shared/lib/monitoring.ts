import * as Sentry from "@sentry/nextjs";
import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";

/**
 * Error reports (Sentry or a Sentry-compatible service), on when a DSN is set. The site holds
 * passports and visas, so a report carries no personal data: no user, IP, cookies, bodies or
 * variables, and secrets are cut out of URLs and messages. What's left is the error, its
 * stack trace and the page.
 */

// path segments and query parameters that carry a secret (invite links, reset links, sign-up)
const TOKEN_PATH = /(\/invites?\/)[^/?#]+/g;
const TOKEN_QUERY = /([?&](?:token|code|state|email)=)[^&#]*/gi;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

export function scrubUrl(url: string): string {
  return url.replace(TOKEN_PATH, "$1[token]").replace(TOKEN_QUERY, "$1[filtered]");
}

export function scrubText(text: string): string {
  return text.replace(EMAIL, "[email]");
}

/** beforeSend: takes out of a report anything that could identify a traveller. */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  delete event.user;
  delete event.extra;
  if (event.request) {
    const { url, headers } = event.request;
    event.request = {
      url: url ? scrubUrl(url) : undefined,
      headers: headers?.["User-Agent"] ? { "User-Agent": headers["User-Agent"] } : undefined,
    };
  }
  for (const ex of event.exception?.values ?? []) {
    if (ex.value) ex.value = scrubText(ex.value);
  }
  if (event.message) event.message = scrubText(event.message);
  event.breadcrumbs = event.breadcrumbs?.flatMap((b) => keepBreadcrumb(b) ?? []);
  return event;
}

/** Pages visited and calls made before the error, with their URLs cleaned; nothing else
 * (console lines and clicked elements can hold anything). */
export function keepBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
  if (crumb.category === "navigation") {
    const { from, to } = (crumb.data ?? {}) as { from?: string; to?: string };
    return { ...crumb, data: { from: from && scrubUrl(from), to: to && scrubUrl(to) } };
  }
  if (crumb.category === "fetch" || crumb.category === "xhr") {
    const { url, method, status_code } = (crumb.data ?? {}) as Record<string, unknown>;
    return {
      ...crumb,
      data: { url: typeof url === "string" ? scrubUrl(url) : undefined, method, status_code },
    };
  }
  return null;
}

/** The options both the browser and the server start Sentry with. */
export function sentryOptions(dsn: string) {
  return {
    dsn,
    release: process.env.NEXT_PUBLIC_APP_RELEASE || undefined,
    environment: process.env.NODE_ENV,
    // errors only: no performance tracing, no session replay
    tracesSampleRate: 0,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { request: { allow: ["user-agent"] }, response: false },
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
    },
    beforeSend: scrubEvent,
    beforeBreadcrumb: keepBreadcrumb,
  } satisfies Sentry.BrowserOptions;
}

/**
 * Reports an error an error boundary caught. Errors that happened on the server arrive here
 * with a digest only: those were reported by the server already (instrumentation.ts).
 */
export function reportError(error: Error & { digest?: string }): void {
  if (error.digest) return;
  Sentry.captureException(error);
}
