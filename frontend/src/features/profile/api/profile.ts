import { useMutation, useQuery } from "@tanstack/react-query";
import { api, type Schemas } from "@/shared/api/client";

export type TravelProfile = Schemas["TravelProfileOut"];

export const useCountries = () =>
  useQuery({
    queryKey: ["visa", "countries"],
    queryFn: () => api<Schemas["CountryOut"][]>("/visa/countries"),
    staleTime: Infinity,
  });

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
