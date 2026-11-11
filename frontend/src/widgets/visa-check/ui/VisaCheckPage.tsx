"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMe } from "@/features/auth";
import { useTravelProfile } from "@/features/profile";
import { SaveDestinationButton } from "@/features/saved";
import { useCountries } from "@/shared/api/countries";
import {
  parseSearch,
  searchHref,
  VisaCheckHome,
  VisaResultView,
  type VisaSearch,
} from "@/features/visa";
import { useIsClient, useStoredString, writeStored } from "@/shared/lib/hooks";

/**
 * Last passport checked with in this browser, kept per account ("…:guest" when logged out),
 * so one person's passport never shows up for someone else using the same computer.
 */
const passportKey = (account: string) => `wayfar:visa-passport:${account}`;

/**
 * /visa-check — open to everyone. The URL holds the search (?from=RU&to=TR&depart=…&return=…), so results
 * can be shared and the back button works. Signed-in travellers start from their passport.
 */
export function VisaCheckPage() {
  const router = useRouter();
  const countries = useCountries();
  const search = parseSearch(useSearchParams());
  const me = useMe();
  const profile = useTravelProfile(!!me.data);
  // whose browser storage to read: wait until /auth/me answers
  const account = me.isPending ? null : (me.data?.id ?? "guest");
  const stored = useStoredString("local", passportKey(account ?? "pending"));
  const remembered = account && stored && /^[A-Z]{2}$/.test(stored) ? stored : null;

  // only after hydration: the server knows neither the profile nor the browser storage
  const hydrated = useIsClient();
  const passport =
    search.passport ?? (hydrated ? (profile.data?.citizenships[0] ?? remembered) : null);

  const submit = (values: VisaSearch) => {
    if (account) writeStored("local", passportKey(account), values.passport);
    router.push(searchHref(values));
  };

  if (search.passport && search.destination) {
    const s = { ...search, passport: search.passport, destination: search.destination };
    return (
      <VisaResultView
        key={searchHref(s)}
        search={s}
        onSubmit={submit}
        extraAction={
          hydrated && me.data ? (
            <SaveDestinationButton
              code={s.destination}
              name={countries.data?.find((c) => c.code === s.destination)?.name ?? s.destination}
            />
          ) : null
        }
        planHref={(to) => {
          const q = new URLSearchParams({ to });
          if (s.depart && s.returnDate) {
            q.set("depart", s.depart);
            q.set("return", s.returnDate);
          }
          return `/trips/new?${q}`;
        }}
      />
    );
  }
  return <VisaCheckHome key={passport ?? "none"} passport={passport} onSubmit={submit} />;
}
