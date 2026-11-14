import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, upload, type Schemas } from "@/shared/api/client";

export type JournalDay = Schemas["JournalDayOut"];
export type JournalPhoto = Schemas["PhotoOut"];
export type JournalDayInput = Schemas["JournalDayIn"];

export const journalKeys = {
  trip: (tripId: string) => ["trip", tripId, "journal"] as const,
};

const base = (tripId: string) => `/trips/${encodeURIComponent(tripId)}/journal`;

/** The days that have something written, a place or a photo. */
export const useJournal = (tripId: string) =>
  useQuery({
    queryKey: journalKeys.trip(tripId),
    queryFn: ({ signal }) => api<JournalDay[]>(base(tripId), { signal }),
  });

export function useSaveDay(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ day, ...body }: JournalDayInput & { day: string }) =>
      api<JournalDay>(`${base(tripId)}/${day}`, { method: "PUT", body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: journalKeys.trip(tripId) }),
  });
}

/** Adds a photo to a day straight away (the dialog shows its progress). */
export function useAddPhoto(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      day,
      file,
      onProgress,
    }: {
      day: string;
      file: File;
      onProgress?: (done: number) => void;
    }) => {
      const form = new FormData();
      form.append("file", file);
      return upload<JournalPhoto>(`${base(tripId)}/${day}/photos`, form, onProgress);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: journalKeys.trip(tripId) }),
  });
}

export function useDeletePhoto(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (photoId: string) =>
      api<void>(`${base(tripId)}/photos/${encodeURIComponent(photoId)}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: journalKeys.trip(tripId) }),
  });
}

/** Where the browser loads a photo from. */
export const photoSrc = (p: JournalPhoto) => `/api${p.url}`;
