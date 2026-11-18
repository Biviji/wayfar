import type { Schemas } from "@/shared/api/client";
import { formatStay, STATUS, type StatusTone, type VisaStatus } from "./status";

type Rule = Schemas["VisaRuleOut"];
type Trip = Schemas["StayFitOut"];

/** Statuses whose stay is limited by `max_stay_days` (no visa decides the length). */
const STAY_LIMITED: VisaStatus[] = ["visa_free", "visa_on_arrival", "eta", "evisa"];

/** Big line on the result card, e.g. "Up to 60 days, no visa needed". */
export function resultHeadline(rule: Rule): string {
  const stay = rule.max_stay_days ? formatStay(rule.max_stay_days) : null;
  switch (rule.status) {
    case "own_country":
      return "This is your country";
    case "free_movement":
      return "No visa needed";
    case "visa_free":
      return stay ? `Up to ${stay}, no visa needed` : "No visa needed";
    case "visa_on_arrival":
      return stay ? `Visa on arrival, up to ${stay}` : "Get a visa when you land";
    case "eta":
      return "Apply for a travel authorisation before you fly";
    case "evisa":
      return "Apply for an e-Visa before you travel";
    case "visa_required":
      return "You need a visa before you travel";
    case "no_admission":
      return "Entry is not allowed right now";
  }
}

/** One sentence under the headline. Only says what the rule itself says. */
export function resultSummary(rule: Rule, passport: string, destination: string): string {
  const stay = rule.max_stay_days ? ` for up to ${formatStay(rule.max_stay_days)}` : "";
  switch (rule.status) {
    case "own_country":
      return `As a citizen of ${destination}, you can enter freely.`;
    case "free_movement":
      return `With a passport from ${passport} you can live and travel in ${destination} freely.`;
    case "visa_free":
      return `With a passport from ${passport} you can visit ${destination} without a visa${stay}.`;
    case "visa_on_arrival":
      return `You get the visa at the airport or border when you arrive in ${destination}${stay ? `, valid${stay}` : ""}.`;
    case "eta":
      return `You don't need a visa, but you must get an electronic travel authorisation before you travel to ${destination}${stay ? `. It lets you stay${stay}` : ""}.`;
    case "evisa":
      return `Apply online before you travel to ${destination}. It usually takes a few days${stay ? ` and lets you stay${stay}` : ""}.`;
    case "visa_required":
      return `Apply at an embassy or visa centre of ${destination} before you go. It can take weeks.`;
    case "no_admission":
      return `Entry to ${destination} is currently suspended for passports from ${passport}.`;
  }
}

const CHIP_MAX = 32;

/** Small facts shown as chips on the result card. */
export function resultChips(rule: Rule): string[] {
  const chips: string[] = [];
  if (STAY_LIMITED.includes(rule.status)) {
    if (rule.stay_rule) chips.push(rule.stay_rule);
    else if (rule.max_stay_days) chips.push(`Up to ${formatStay(rule.max_stay_days)}`);
  }
  // short facts only: longer fee or timing notes are read in "What you'll need"
  const { fee, processing } = rule.authorization ?? {};
  if (fee && fee.length <= CHIP_MAX) chips.push(`Fee: ${fee}`);
  if (processing && processing.length <= CHIP_MAX) chips.push(`Processing: ${processing}`);
  return chips;
}

export interface TripLine {
  tone: "ok" | "bad" | "info";
  lead: string;
  text: string;
}

/** "Your 15-day trip: fits within the 60-day limit." — null when no length was given. */
export function tripLine(rule: Rule | null, trip: Trip): TripLine | null {
  if (!trip.days) return null;
  const lead = `Your ${trip.days}-day trip:`;
  const max = rule?.max_stay_days;
  switch (trip.fit) {
    case "fits":
      if (rule?.status === "own_country")
        return { tone: "ok", lead, text: " no limit for citizens." };
      return {
        tone: "ok",
        lead,
        text: ` fits within the ${max}-day limit.${rule?.status === "visa_free" ? " No visa needed." : ""}`,
      };
    case "too_long":
      return {
        tone: "bad",
        lead,
        text: ` is longer than the ${max}-day limit. For a longer stay you need a visa. Ask the embassy which one.`,
      };
    case "not_applicable":
      return {
        tone: "info",
        lead,
        text: " you need a visa whatever the length. The visa decides how long you can stay.",
      };
    case "unknown":
      return {
        tone: "info",
        lead,
        text: " we don't know the stay limit. Confirm with the embassy.",
      };
  }
}

export const toneOf = (rule: Rule): StatusTone => STATUS[rule.status].tone;
