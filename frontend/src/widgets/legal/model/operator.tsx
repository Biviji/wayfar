/**
 * Who runs Wayfar, as the legal pages name them. Fill in the two bracketed values before
 * launch: the operator's full legal name and a postal address where letters reach them
 * (the PDPA and the GDPR both require a way to contact the data controller).
 */
export const OPERATOR = {
  name: "[Your full legal name]",
  address: "[Your postal address], Malaysia",
  privacyEmail: "privacy@wayfar.app",
  supportEmail: "support@wayfar.app",
} as const;

/** The date the texts last changed (shown at the top of each page). */
export const LEGAL_UPDATED = "30 November 2026";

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
