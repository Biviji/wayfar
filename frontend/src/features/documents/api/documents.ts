import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, upload, type Schemas } from "@/shared/api/client";

export type TripDocument = Schemas["DocumentOut"];
export type DocCategory = TripDocument["category"];
export type DocumentUpdate = Schemas["DocumentUpdateIn"];

export const documentKeys = {
  trip: (tripId: string) => ["trip", tripId, "documents"] as const,
};

const base = (tripId: string) => `/trips/${encodeURIComponent(tripId)}/documents`;

/** A trip's documents, oldest first. */
export const useDocuments = (tripId: string) =>
  useQuery({
    queryKey: documentKeys.trip(tripId),
    queryFn: ({ signal }) => api<TripDocument[]>(base(tripId), { signal }),
  });

/** Uploads a file to the trip (it is saved straight away; the dialog then names it). */
export function useUploadDocument(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      file,
      onProgress,
      signal,
    }: {
      file: File;
      onProgress?: (done: number) => void;
      signal?: AbortSignal;
    }) => {
      const form = new FormData();
      form.append("file", file);
      return upload<TripDocument>(base(tripId), form, onProgress, signal);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: documentKeys.trip(tripId) }),
  });
}

export function useUpdateDocument(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: DocumentUpdate & { id: string }) =>
      api<TripDocument>(`${base(tripId)}/${encodeURIComponent(id)}`, { method: "PATCH", body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: documentKeys.trip(tripId) }),
  });
}

export function useDeleteDocument(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<void>(`${base(tripId)}/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: documentKeys.trip(tripId) }),
  });
}

/** Where the browser opens or saves a document's file. */
export const fileUrl = (doc: TripDocument, download = false) =>
  `/api${doc.url}${download ? "?download=true" : ""}`;
