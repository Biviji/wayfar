"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMe } from "@/features/auth";
import { useTravelProfile } from "@/features/profile";
import {
  parseSearch,
  searchHref,
  VisaCheckHome,
  VisaResultView,
  type VisaSearch,
} from "@/features/visa";
import { useIsClient, useStoredString, writeStored } from "@/shared/lib/hooks";

/** Last passport a visitor checked with, so guests don't have to pick it every time. */
const PASSPORT_KEY = "wayfar:visa-passport";

/**
 * /visa-check — open to everyone. The URL holds the search (?from=RU&to=TR&days=15), so results
 * can be shared and the back button works. Signed-in travellers start from their passport.
 */
export function VisaCheckPage() {
  const router = useRouter();
  const search = parseSearch(useSearchParams());
  const me = useMe();
  const profile = useTravelProfile(!!me.data);
  const stored = useStoredString("local", PASSPORT_KEY);
  const remembered = stored && /^[A-Z]{2}$/.test(stored) ? stored : null;

  // only after hydration: the server knows neither the profile nor the browser storage
  const hydrated = useIsClient();
  const passport =
    search.passport ?? (hydrated ? (profile.data?.citizenships[0] ?? remembered) : null);

  const submit = (values: VisaSearch) => {
    writeStored("local", PASSPORT_KEY, values.passport);
    router.push(searchHref(values));
  };

  if (search.passport && search.destination) {
    const s = { passport: search.passport, destination: search.destination, days: search.days };
    return (
      <VisaResultView
        key={`${s.passport}-${s.destination}-${s.days ?? ""}`}
        search={s}
        onSubmit={submit}
        planHref={(to) => `/trips/new?to=${to}`}
      />
    );
  }
  return <VisaCheckHome key={passport ?? "none"} passport={passport} onSubmit={submit} />;
}
