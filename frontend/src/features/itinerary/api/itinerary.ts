import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type Schemas } from "@/shared/api/client";
import { reorderDay } from "../model/plan";

export type PlanItem = Schemas["ItemOut"];
export type PlanItemInput = Schemas["ItemIn"];
export type PlanItemUpdate = Schemas["ItemUpdateIn"];
export type Category = PlanItem["category"];

export const itineraryKeys = {
  trip: (tripId: string) => ["itinerary", tripId] as const,
};

const itemsUrl = (tripId: string) => `/trips/${encodeURIComponent(tripId)}/items`;

/** Everything planned for a trip, in plan order (by day, timed first, then untimed). */
export const usePlanItems = (tripId: string) =>
  useQuery({
    queryKey: itineraryKeys.trip(tripId),
    queryFn: () => api<PlanItem[]>(itemsUrl(tripId)),
  });

function useRefresh(tripId: string) {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: itineraryKeys.trip(tripId) });
}

export function useAddPlanItem(tripId: string) {
  const refresh = useRefresh(tripId);
  return useMutation({
    mutationFn: (body: PlanItemInput) => api<PlanItem>(itemsUrl(tripId), { method: "POST", body }),
    onSuccess: refresh,
  });
}

export function useUpdatePlanItem(tripId: string) {
  const refresh = useRefresh(tripId);
  return useMutation({
    mutationFn: ({ id, ...body }: PlanItemUpdate & { id: string }) =>
      api<PlanItem>(`${itemsUrl(tripId)}/${encodeURIComponent(id)}`, { method: "PATCH", body }),
    onSuccess: refresh,
  });
}

/**
 * Put a day's activities in a new order (they move through the day's time slots). The list,
 * the map and the numbers change at once; if saving fails, they go back.
 */
export function useReorderPlanItems(tripId: string) {
  const qc = useQueryClient();
  const key = itineraryKeys.trip(tripId);
  return useMutation({
    mutationFn: (body: { day: string; ids: string[] }) =>
      api<PlanItem[]>(`${itemsUrl(tripId)}/reorder`, { method: "POST", body }),
    onMutate: async ({ day, ids }) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<PlanItem[]>(key);
      if (before) {
        const moved = reorderDay(
          before.filter((i) => i.day === day),
          ids,
        );
        let k = 0;
        // the day's items keep their place in the list, in the new order
        qc.setQueryData<PlanItem[]>(
          key,
          before.map((i) => (i.day === day ? moved[k++] : i)),
        );
      }
      return { before };
    },
    onError: (_error, _vars, context) => {
      if (context?.before) qc.setQueryData(key, context.before);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}

export function useDeletePlanItem(tripId: string) {
  const refresh = useRefresh(tripId);
  return useMutation({
    mutationFn: (id: string) =>
      api<void>(`${itemsUrl(tripId)}/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: refresh,
  });
}
