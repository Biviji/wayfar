import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "@/shared/api/client";

/**
 * Puts server-side field errors on the matching inputs.
 * `fields` maps API field names to the form's field names (e.g. accept_terms → acceptTerms);
 * only those are shown under inputs. Returns the message for the form-level alert, or null
 * when every error was shown next to its field.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: Record<string, Path<T>>,
): string | null {
  if (!(error instanceof ApiError)) return "Something went wrong. Try again.";
  const entries = Object.entries(error.fieldErrors);
  const shown = entries.filter(([field]) => field in fields);
  shown.forEach(([field, message], i) => {
    setError(fields[field], { type: "server", message }, { shouldFocus: i === 0 });
  });
  if (shown.length === 0 || shown.length < entries.length) return error.message;
  return null;
}

/** "Fix 3 things below to continue." */
export function fixSummary(count: number): string {
  return `Fix ${count} thing${count === 1 ? "" : "s"} below to continue.`;
}
