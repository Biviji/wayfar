import { useQuery } from "@tanstack/react-query";
import { api, type Schemas } from "./client";

export type Country = Schemas["CountryOut"];

/** All 199 countries (ISO-2 code + English name), sorted by name. Cached for the session. */
export const useCountries = () =>
  useQuery({
    queryKey: ["countries"],
    queryFn: () => api<Country[]>("/visa/countries"),
    staleTime: Infinity,
  });
