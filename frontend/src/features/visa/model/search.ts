import { z } from "zod";

export const SEARCH_MESSAGES = {
  passport: "Choose the country that issued your passport",
  destination: "Choose where you're going",
  days: "Enter a stay between 1 and 365 days",
} as const;

const COUNTRY = /^[A-Z]{2}$/;

export const visaSearchSchema = z.object({
  passport: z.string().regex(COUNTRY, SEARCH_MESSAGES.passport),
  destination: z.string().regex(COUNTRY, SEARCH_MESSAGES.destination),
  days: z.number().int().min(1, SEARCH_MESSAGES.days).max(365, SEARCH_MESSAGES.days).nullable(),
});

export type VisaSearch = z.infer<typeof visaSearchSchema>;

/** Reads `?from=RU&to=TR&days=15`. Anything malformed is dropped, never trusted. */
export function parseSearch(params: { get(name: string): string | null }) {
  const code = (v: string | null) => {
    const c = v?.trim().toUpperCase() ?? "";
    return COUNTRY.test(c) ? c : null;
  };
  const rawDays = Number(params.get("days"));
  const days = Number.isInteger(rawDays) && rawDays >= 1 && rawDays <= 365 ? rawDays : null;
  return { passport: code(params.get("from")), destination: code(params.get("to")), days };
}

/** `/visa-check?from=RU&to=TR&days=15` */
export function searchHref(s: {
  passport?: string | null;
  destination?: string | null;
  days?: number | null;
}) {
  const q = new URLSearchParams();
  if (s.passport) q.set("from", s.passport);
  if (s.destination) q.set("to", s.destination);
  if (s.days) q.set("days", String(s.days));
  const query = q.toString();
  return query ? `/visa-check?${query}` : "/visa-check";
}
