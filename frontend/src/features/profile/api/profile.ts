import { useMutation, useQuery } from "@tanstack/react-query";
import { api, ApiError, type Schemas } from "@/shared/api/client";

export type TravelProfile = Schemas["TravelProfileOut"];

export const useCurrencies = () =>
  useQuery({
    queryKey: ["profile", "currencies"],
    queryFn: () => api<Schemas["CurrencyOut"][]>("/profile/currencies"),
    staleTime: Infinity,
  });

export const useSaveTravelProfile = () =>
  useMutation({
    mutationFn: (body: Schemas["TravelProfileIn"]) =>
      api<TravelProfile>("/profile/travel", { method: "PUT", body }),
  });

/**
 * The signed-in traveller's documents. null when signed out or not set up yet, so pages that
 * also work for guests (visa check) can use it without handling errors.
 */
export const useTravelProfile = (enabled = true) =>
  useQuery({
    queryKey: ["profile", "travel"],
    queryFn: async () => {
      try {
        return await api<TravelProfile>("/profile/travel");
      } catch (error) {
        if (error instanceof ApiError && [401, 403, 404].includes(error.status)) return null;
        throw error;
      }
    },
    enabled,
    staleTime: 5 * 60_000,
  });
