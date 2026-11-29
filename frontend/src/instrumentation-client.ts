import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "@/shared/lib/monitoring";

// Error reports from the browser, when the image was built with a DSN (NEXT_PUBLIC_SENTRY_DSN).
// They go through this site (app/monitoring/route.ts), so Sentry never sees visitors' addresses
// and blockers that stop third-party trackers don't drop them.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn) Sentry.init({ ...sentryOptions(dsn), tunnel: "/monitoring" });
