import * as Sentry from "@sentry/nextjs";

/** Error reports from the website's server (pages, route handlers), when SENTRY_DSN is set. */
export async function register() {
  const dsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn || process.env.NEXT_RUNTIME !== "nodejs") return;
  const { sentryOptions } = await import("@/shared/lib/monitoring");
  Sentry.init(sentryOptions(dsn));
}

export const onRequestError = Sentry.captureRequestError;
