/**
 * Travel profile rules. They mirror backend/app/modules/profile/schemas.py.
 * Dates come from <input type="date"> as "YYYY-MM-DD", so they compare as strings.
 */
import { z } from "zod";

export const PROFILE_MESSAGES = {
  citizenshipFirst: "Choose the country that issued your passport",
  citizenshipExtra: "Choose a country or remove this line",
  citizenshipDuplicate: "Each citizenship can be added once",
  expiryRequired: "Enter your passport's expiry date",
  expiryPast: "This passport has expired. Enter the expiry date of a valid passport",
  expiryTooFar: "Check the year: passports are valid for up to 15 years",
  dobFuture: "Enter a date in the past",
  dobYear: "Check the year",
  airportLong: "Use 60 characters or fewer",
} as const;

export const MAX_CITIZENSHIPS = 3;

/** Today as YYYY-MM-DD in the person's own time zone. */
export function todayIso(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const isIsoDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export function travelProfileSchema(today = todayIso()) {
  const maxExpiryYear = Number(today.slice(0, 4)) + 15;
  return z
    .object({
      citizenships: z.array(z.object({ code: z.string() })).min(1),
      passportExpiry: z
        .string()
        .min(1, PROFILE_MESSAGES.expiryRequired)
        .refine(isIsoDate, PROFILE_MESSAGES.expiryRequired)
        .refine((v) => !isIsoDate(v) || v > today, PROFILE_MESSAGES.expiryPast)
        .refine(
          (v) => !isIsoDate(v) || Number(v.slice(0, 4)) <= maxExpiryYear,
          PROFILE_MESSAGES.expiryTooFar,
        ),
      dateOfBirth: z
        .string()
        .refine((v) => !v || isIsoDate(v), PROFILE_MESSAGES.dobYear)
        .refine((v) => !v || v < today, PROFILE_MESSAGES.dobFuture)
        .refine((v) => !v || Number(v.slice(0, 4)) >= 1900, PROFILE_MESSAGES.dobYear),
      residence: z.string(),
      homeAirport: z.string().trim().max(60, PROFILE_MESSAGES.airportLong),
      currency: z.string(),
    })
    .superRefine((v, ctx) => {
      const seen = new Set<string>();
      v.citizenships.forEach(({ code }, i) => {
        if (!code) {
          ctx.addIssue({
            code: "custom",
            path: ["citizenships", i, "code"],
            message:
              i === 0 ? PROFILE_MESSAGES.citizenshipFirst : PROFILE_MESSAGES.citizenshipExtra,
          });
        } else if (seen.has(code)) {
          ctx.addIssue({
            code: "custom",
            path: ["citizenships", i, "code"],
            message: PROFILE_MESSAGES.citizenshipDuplicate,
          });
        }
        seen.add(code);
      });
    });
}

export type TravelProfileValues = z.input<ReturnType<typeof travelProfileSchema>>;

/** Form values → API body (empty optional fields become null). */
export function toApi(v: TravelProfileValues) {
  return {
    citizenships: v.citizenships.map((c) => c.code),
    passport_expiry: v.passportExpiry,
    date_of_birth: v.dateOfBirth || null,
    residence: v.residence || null,
    home_airport: v.homeAirport.trim() || null,
    currency: v.currency || null,
  };
}
