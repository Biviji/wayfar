/**
 * Facts about the bundled visa dataset (data/wayfar-visa.json).
 * Kept as constants so public pages don't load 39k rules; a unit test keeps them in sync.
 */
export const visaDataset = {
  /** Date the dataset was generated / last checked (ISO). */
  generated: "2026-11-07",
  /** Number of passports covered. */
  passportCount: 199,
} as const;

/** "2026-11-07" → "7 Nov 2026" (en-GB, timezone independent). */
export function formatDatasetDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
