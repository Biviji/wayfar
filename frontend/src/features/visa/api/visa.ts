import { useQuery } from "@tanstack/react-query";
import { api, type Schemas } from "@/shared/api/client";

export type VisaCheck = Schemas["VisaCheckOut"];
export type DestinationStatus = Schemas["DestinationStatusOut"];

/** Short status for every destination, for one passport (country picker and cards). */
export const useDestinations = (passport: string | null | undefined) =>
  useQuery({
    queryKey: ["visa", "destinations", passport],
    queryFn: () => api<DestinationStatus[]>(`/visa/passports/${passport}/destinations`),
    enabled: !!passport,
    staleTime: 10 * 60_000,
  });

export interface VisaCheckParams {
  passport: string;
  destination: string;
  days?: number | null;
}

/** Full rule for passport → destination, and whether `days` fits. Read only through here. */
export function getVisaRule({ passport, destination, days }: VisaCheckParams) {
  const q = new URLSearchParams({ passport, destination });
  if (days) q.set("days", String(days));
  return api<VisaCheck>(`/visa/check?${q.toString()}`);
}

export const useVisaCheck = (params: VisaCheckParams | null) =>
  useQuery({
    queryKey: ["visa", "check", params?.passport, params?.destination, params?.days ?? null],
    queryFn: () => getVisaRule(params!),
    enabled: !!params,
    staleTime: 10 * 60_000,
  });
