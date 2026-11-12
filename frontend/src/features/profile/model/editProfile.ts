import { z } from "zod";

export const BIO_MAX = 300;

/** Mirrors the API rules (people/schemas.py) so most mistakes show before saving. */
export const USERNAME_MESSAGE =
  "Use 3–30 lowercase letters, numbers, dots or underscores, starting and ending with a letter or number";

const RESERVED = new Set([
  "me", "admin", "wayfar", "support", "help", "settings", "followers", "following",
  "api", "login", "logout", "register", "null", "undefined", "about", "privacy", "terms",
]); // prettier-ignore

export const editProfileSchema = z.object({
  name: z
    .string()
    .transform((v) => v.trim().replace(/\s+/g, " "))
    .pipe(
      z
        .string()
        .min(2, "Enter your full name")
        .max(100, "Use 100 characters or fewer")
        .regex(/\p{L}/u, "Enter your name using letters")
        // same rule as the server: letters in any alphabet (with marks), spaces, . ' ’ -
        .regex(/^[\p{L}\p{M} .'’-]+$/u, "Use only letters, spaces, hyphens and apostrophes"),
    ),
  username: z
    .string()
    .transform((v) => v.trim().toLowerCase().replace(/^@/, ""))
    .pipe(
      z
        .string()
        .min(3, USERNAME_MESSAGE)
        .max(30, USERNAME_MESSAGE)
        .regex(/^[a-z0-9](?:[a-z0-9._]*[a-z0-9])?$/, USERNAME_MESSAGE)
        .refine((v) => !v.includes(".."), USERNAME_MESSAGE)
        .refine((v) => !RESERVED.has(v), "This username is reserved. Try another one"),
    ),
  location: z.string().trim().max(60, "Use 60 characters or fewer"),
  bio: z.string().trim().max(BIO_MAX, `Use ${BIO_MAX} characters or fewer`),
});

export type EditProfileValues = z.input<typeof editProfileSchema>;
export type EditProfileData = z.output<typeof editProfileSchema>;
