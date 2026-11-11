import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type Schemas } from "@/shared/api/client";

export type SavedDestination = Schemas["SavedDestinationOut"];

export const savedKeys = { destinations: ["saved", "destinations"] as const };

export const savedQuery = () =>
  queryOptions({
    queryKey: savedKeys.destinations,
    queryFn: () => api<SavedDestination[]>("/saved/destinations"),
  });

export const useSavedDestinations = (enabled = true) => useQuery({ ...savedQuery(), enabled });

/** Save or unsave a country; the list updates straight away and rolls back on error. */
export function useToggleSaved() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, save }: { code: string; save: boolean }) =>
      api<void>(`/saved/destinations/${encodeURIComponent(code)}`, {
        method: save ? "PUT" : "DELETE",
      }),
    onMutate: async ({ code, save }) => {
      await qc.cancelQueries({ queryKey: savedKeys.destinations });
      const before = qc.getQueryData<SavedDestination[]>(savedKeys.destinations);
      if (before && !save) {
        qc.setQueryData(
          savedKeys.destinations,
          before.filter((d) => d.code !== code),
        );
      }
      return { before };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.before) qc.setQueryData(savedKeys.destinations, ctx.before);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: savedKeys.destinations }),
  });
}
