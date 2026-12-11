import { IS_DEMO } from "@/shared/config/demo";

/**
 * Who runs Wayfar, as the legal pages name them. The contact address comes from
 * NEXT_PUBLIC_CONTACT_EMAIL (read at build time): one inbox for privacy requests and support.
 * The PDPA and the GDPR both require a way to contact the data controller.
 */
const contact = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export const OPERATOR = {
  name: "Valeriia Skubeeva",
  address: "Kuala Lumpur, Malaysia",
  privacyEmail: contact ?? "privacy@wayfar.app",
  supportEmail: contact ?? "support@wayfar.app",
} as const;

/** The date the texts last changed (shown at the top of each page). */
export const LEGAL_UPDATED = "10 December 2026";

/** How long the systems keep things (deploy/compose.yaml, backend settings): one place, so the
 * texts can't drift from the setup. */
export const KEEP = {
  backupDays: 30,
  fileVersionsDays: 30,
  emailRecordDays: 30,
  sessionHours: 12,
  sessionDaysRemember: 30,
  codeMinutes: 10,
  resetMinutes: 30,
  errorReportDays: 90,
} as const;

/**
 * The live demo (deploy/DEMO.md) runs on free hosting instead of the setup the texts describe,
 * and says so at the top of the privacy policy and the terms.
 */
export const DEMO_NOTICE = IS_DEMO ? (
  <>
    <b>This is a portfolio demo, not a live service.</b> It runs on free hosting instead of the
    servers described below: the website on Vercel, the API on Render and the database on Neon
    (Frankfurt, Germany). It sends no email and doesn&apos;t scan uploads for viruses. Please
    don&apos;t add real passport details or documents. Demo data may be deleted at any time.
  </>
) : undefined;
