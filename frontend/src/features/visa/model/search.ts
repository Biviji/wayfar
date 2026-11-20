import { z } from "zod";
import { daysInclusive, toUtc } from "@/shared/lib/dates";

export const SEARCH_MESSAGES = {
  passport: "Choose the country that issued your passport",
  destination: "Choose where you're going",
  days: "Enter a stay between 1 and 365 days",
  dates: "Return can't be before departure",
} as const;

const COUNTRY = /^[A-Z]{2}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const isRealDate = (v: string) =>
  ISO_DATE.test(v) && new Date(toUtc(v)).toISOString().slice(0, 10) === v;

export const visaSearchSchema = z
  .object({
    passport: z.string().regex(COUNTRY, SEARCH_MESSAGES.passport),
    destination: z.string().regex(COUNTRY, SEARCH_MESSAGES.destination),
    depart: z.string().refine(isRealDate).nullable(),
    returnDate: z.string().refine(isRealDate).nullable(),
    days: z.number().int().min(1, SEARCH_MESSAGES.days).max(365, SEARCH_MESSAGES.days).nullable(),
  })
  .refine((v) => !v.depart || !v.returnDate || v.returnDate >= v.depart, {
    message: SEARCH_MESSAGES.dates,
    path: ["returnDate"],
  })
  // exact dates decide the length of stay; otherwise keep a picked length (e.g. "14 days")
  .transform((v) => ({
    ...v,
    days: v.depart && v.returnDate ? daysInclusive(v.depart, v.returnDate) : v.days,
  }));

export type VisaSearch = z.output<typeof visaSearchSchema>;

/**
 * Reads `?from=RU&to=TR&depart=2026-12-01&return=2026-12-15` (or `&days=15`).
 * Anything malformed is dropped, never trusted.
 */
export function parseSearch(params: { get(name: string): string | null }) {
  const code = (v: string | null) => {
    const c = v?.trim().toUpperCase() ?? "";
    return COUNTRY.test(c) ? c : null;
  };
  const date = (v: string | null) => (v && isRealDate(v) ? v : null);
  const depart = date(params.get("depart"));
  let returnDate = date(params.get("return"));
  if (depart && returnDate && returnDate < depart) returnDate = null;

  const rawDays = Number(params.get("days"));
  const days =
    depart && returnDate
      ? daysInclusive(depart, returnDate)
      : Number.isInteger(rawDays) && rawDays >= 1 && rawDays <= 365
        ? rawDays
        : null;

  return {
    passport: code(params.get("from")),
    destination: code(params.get("to")),
    depart,
    returnDate,
    days,
  };
}

/** The visa-type chips on the visa check home; ids are the status tones. */
export type ExploreFilter = "all" | "success" | "info" | "violet" | "danger";

/** How each chip reads in the URL (`?type=visa-free`). */
const FILTER_SLUGS: Record<Exclude<ExploreFilter, "all">, string> = {
  success: "visa-free",
  info: "on-arrival",
  violet: "e-visa",
  danger: "visa-required",
};

export interface ExploreView {
  filter: ExploreFilter;
  officialOnly: boolean;
}

/** Reads the destination list's `?type=visa-free&official=1`; anything else is "all". */
export function parseExplore(params: { get(name: string): string | null }): ExploreView {
  const slug = params.get("type");
  const found = Object.entries(FILTER_SLUGS).find(([, s]) => s === slug);
  return {
    filter: (found?.[0] as ExploreFilter | undefined) ?? "all",
    officialOnly: params.get("official") === "1",
  };
}

/**
 * `/visa-check?from=RU&to=TR&depart=…&return=…`, or `&days=15` without dates; the home's
 * destination list adds `&type=visa-free&official=1`.
 */
export function searchHref(
  s: {
    passport?: string | null;
    destination?: string | null;
    depart?: string | null;
    returnDate?: string | null;
    days?: number | null;
  } & Partial<ExploreView>,
) {
  const q = new URLSearchParams();
  if (s.passport) q.set("from", s.passport);
  if (s.destination) q.set("to", s.destination);
  if (s.depart) q.set("depart", s.depart);
  if (s.returnDate) q.set("return", s.returnDate);
  if (s.days && !(s.depart && s.returnDate)) q.set("days", String(s.days));
  if (s.filter && s.filter !== "all") q.set("type", FILTER_SLUGS[s.filter]);
  if (s.officialOnly) q.set("official", "1");
  const query = q.toString();
  return query ? `/visa-check?${query}` : "/visa-check";
}
