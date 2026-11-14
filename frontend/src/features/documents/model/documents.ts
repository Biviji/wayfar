import type { DocCategory, TripDocument } from "../api/documents";

/** The groups, in the order the page shows them. */
export const CATEGORIES: { id: DocCategory; label: string }[] = [
  { id: "identity", label: "Identity & entry" },
  { id: "flights", label: "Flights" },
  { id: "stays", label: "Stays" },
  { id: "tickets", label: "Tickets" },
  { id: "other", label: "Other" },
];

export const categoryLabel = (id: DocCategory) =>
  CATEGORIES.find((c) => c.id === id)?.label ?? "Other";

/** Documents matching the search (title, line under it, file name), grouped; empty groups left out. */
export function groupDocuments(docs: TripDocument[], query: string) {
  const q = query.trim().toLowerCase();
  const shown = q
    ? docs.filter((d) =>
        [d.title, d.subtitle ?? "", d.filename].some((t) => t.toLowerCase().includes(q)),
      )
    : docs;
  return CATEGORIES.map((c) => ({ ...c, docs: shown.filter((d) => d.category === c.id) })).filter(
    (g) => g.docs.length > 0,
  );
}

/** "2.4 MB", "820 KB". */
export function fileSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** What the browser will accept in the file picker. */
export const ACCEPT = "application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png";
export const MAX_BYTES = 20 * 1024 * 1024;

/** Checked before uploading, so a wrong file gets a message at once (the server checks again). */
export function checkFile(file: File): string | null {
  if (file.size > MAX_BYTES) return "That file is over 20 MB. Choose a smaller one.";
  const ok =
    /\.(pdf|jpe?g|png)$/i.test(file.name) ||
    /^(application\/pdf|image\/(jpeg|png))$/.test(file.type);
  return ok ? null : "Use a PDF, JPG or PNG file.";
}
