import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type Schemas } from "@/shared/api/client";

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

export function useDeletePlanItem(tripId: string) {
  const refresh = useRefresh(tripId);
  return useMutation({
    mutationFn: (id: string) =>
      api<void>(`${itemsUrl(tripId)}/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: refresh,
  });
}
