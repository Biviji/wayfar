import type { Schemas } from "@/shared/api/client";

export type VisaStatus = Schemas["VisaRuleOut"]["status"];
export type StatusTone = "success" | "info" | "violet" | "danger" | "neutral";

interface StatusMeta {
  /** Short label for pills and the result headline. */
  label: string;
  /** Uppercase eyebrow on the result card. */
  eyebrow: string;
  tone: StatusTone;
  /** One-line explanation (legend "What the results mean"). */
  meaning: string;
}

export const STATUS: Record<VisaStatus, StatusMeta> = {
  own_country: {
    label: "Your country",
    eyebrow: "Your country",
    tone: "success",
    meaning: "You're a citizen, so you can enter freely.",
  },
  free_movement: {
    label: "Free movement",
    eyebrow: "Free movement",
    tone: "success",
    meaning: "Citizens can live and travel here freely, often with just an ID card.",
  },
  visa_free: {
    label: "Visa-free",
    eyebrow: "Visa-free",
    tone: "success",
    meaning: "Go with your passport. Stay up to the number of days shown.",
  },
  visa_on_arrival: {
    label: "Visa on arrival",
    eyebrow: "Visa on arrival",
    tone: "info",
    meaning: "Get the visa at the airport or border when you land.",
  },
  eta: {
    label: "ETA",
    eyebrow: "Travel authorisation",
    tone: "violet",
    meaning: "No visa, but apply online for a travel authorisation before you fly.",
  },
  evisa: {
    label: "e-Visa",
    eyebrow: "e-Visa",
    tone: "violet",
    meaning: "Apply online before you travel. Usually takes a few days.",
  },
  visa_required: {
    label: "Visa required",
    eyebrow: "Visa required",
    tone: "danger",
    meaning: "Apply at an embassy or visa centre. Can take weeks.",
  },
  no_admission: {
    label: "Entry not allowed",
    eyebrow: "Entry not allowed",
    tone: "danger",
    meaning: "Entry is currently suspended for this passport.",
  },
};

/** Text on tint, per tone (design tokens). */
export const TONE_COLORS: Record<StatusTone, { bg: string; fg: string; panel: string }> = {
  success: { bg: "var(--status-free-bg)", fg: "var(--status-free-text)", panel: "#E4F3E9" },
  info: { bg: "var(--accent-soft-2)", fg: "var(--status-arrival-text)", panel: "#E8F0FD" },
  violet: { bg: "var(--status-evisa-bg)", fg: "var(--status-evisa-text)", panel: "#EEEDFB" },
  danger: { bg: "var(--status-denied-bg)", fg: "var(--status-denied-text)", panel: "#FBE9E6" },
  neutral: { bg: "var(--divider)", fg: "var(--text)", panel: "var(--surface)" },
};

/** "60 days", "1 year", "2 years". */
export function formatStay(days: number): string {
  if (days >= 365 && days % 365 === 0) {
    const years = days / 365;
    return `${years} year${years === 1 ? "" : "s"}`;
  }
  return `${days} day${days === 1 ? "" : "s"}`;
}

/** Pill text: "Visa-free · 60 days", "e-Visa", "No visa data". */
export function statusPill(status: VisaStatus | null | undefined, maxStayDays?: number | null) {
  if (!status) return { text: "No visa data", tone: "neutral" as const };
  const meta = STATUS[status];
  const stay =
    maxStayDays && ["visa_free", "visa_on_arrival", "eta", "evisa"].includes(status)
      ? ` · ${formatStay(maxStayDays)}`
      : "";
  return { text: `${meta.label}${stay}`, tone: meta.tone };
}

/** "7 Nov 2026" from "2026-11-07" (timezone independent). */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Destinations shown as cards on the visa check page (a fixed editorial list, not personalised). */
export const POPULAR_DESTINATIONS = ["TR", "GE", "TH", "VN", "AE", "ID", "IN", "JP", "FR", "US"];
