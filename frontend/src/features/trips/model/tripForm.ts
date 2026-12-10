import { z } from "zod";

export const NOTES_MAX = 500;
const MAX_DAYS = 365;
/** Titles are quoted in invite emails, so they can't carry a web address. */
const WEB_ADDRESS =
  /:\/\/|\bwww\.|[\p{L}\p{N}_]\.(?:com|net|org|info|biz|io|co|app|me|xyz|site|online|shop|top|link|click)(?![\p{L}\p{N}_])/iu;

/** Mirrors the API rules (trips/schemas.py). Dates are optional only for drafts. */
export const tripFormSchema = z
  .object({
    destination: z.string().regex(/^[A-Z]{2}$/, "Choose where you're going"),
    start: z.string().nullable(),
    end: z.string().nullable(),
    title: z
      .string()
      .transform((v) => v.trim().replace(/\s+/g, " "))
      .pipe(
        z
          .string()
          .min(1, "Give your trip a name")
          .max(80, "Use 80 characters or fewer")
          .refine((v) => !WEB_ADDRESS.test(v), "A trip name can't include a web address"),
      ),
    notes: z.string().trim().max(NOTES_MAX, `Use ${NOTES_MAX} characters or fewer`),
    visibility: z.enum(["private", "followers", "public"]),
    /** "Save as draft" skips the dates. */
    draft: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.draft) return;
    if (!v.start || !v.end) {
      ctx.addIssue({ code: "custom", path: ["start"], message: "Choose your travel dates" });
      return;
    }
    if (v.end < v.start) {
      ctx.addIssue({
        code: "custom",
        path: ["start"],
        message: "The trip can't end before it starts",
      });
    }
    const days = (Date.parse(v.end) - Date.parse(v.start)) / 86_400_000 + 1;
    if (days > MAX_DAYS) {
      ctx.addIssue({
        code: "custom",
        path: ["start"],
        message: `A trip can be up to ${MAX_DAYS} days`,
      });
    }
  });

export type TripFormValues = z.input<typeof tripFormSchema>;
export type TripFormData = z.output<typeof tripFormSchema>;
