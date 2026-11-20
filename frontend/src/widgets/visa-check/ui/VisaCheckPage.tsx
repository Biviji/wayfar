"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMe } from "@/features/auth";
import { useTravelProfile } from "@/features/profile";
import { SaveDestinationButton } from "@/features/saved";
import { useCountries } from "@/shared/api/countries";
import {
  parseExplore,
  parseSearch,
  searchHref,
  VisaCheckHome,
  VisaResultView,
  type ExploreView,
  type VisaSearch,
} from "@/features/visa";
import { useIsClient, useStoredString, writeStored } from "@/shared/lib/hooks";

/**
 * Last passport checked with in this browser, kept per account ("…:guest" when logged out),
 * so one person's passport never shows up for someone else using the same computer.
 */
const passportKey = (account: string) => `wayfar:visa-passport:${account}`;

/** The destination list last left in this tab (passport + filters), for "← Visa check". */
const LIST_KEY = "wayfar:visa-list";

/**
 * /visa-check — open to everyone. The URL holds the search (?from=RU&to=TR&depart=…&return=…), so results
 * can be shared and the back button works. Signed-in travellers start from their passport.
 */
export function VisaCheckPage() {
  const router = useRouter();
  const countries = useCountries();
  const params = useSearchParams();
  const search = parseSearch(params);
  const view = parseExplore(params);
  const lastList = useStoredString("session", LIST_KEY);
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

  const remember = (code: string | null) => {
    if (account && code) writeStored("local", passportKey(account), code);
  };

  const submit = (values: VisaSearch) => {
    remember(values.passport);
    router.push(searchHref(values));
  };

  // the list's passport and filters live in the URL (replaced, not pushed), so Back and
  // "← Visa check" return to the list as it was left
  const showList = (code: string | null, next: ExploreView) =>
    router.replace(searchHref({ passport: code, ...next }), { scroll: false });

  const onList = !(search.passport && search.destination);
  const listHref = search.passport ? searchHref({ passport: search.passport, ...view }) : null;
  useEffect(() => {
    if (onList && listHref) writeStored("session", LIST_KEY, listHref);
  }, [onList, listHref]);

  if (search.passport && search.destination) {
    const s = { ...search, passport: search.passport, destination: search.destination };
    const back =
      lastList && parseSearch(new URL(lastList, "http://x").searchParams).passport === s.passport
        ? lastList
        : undefined;
    return (
      <VisaResultView
        key={searchHref(s)}
        search={s}
        onSubmit={submit}
        backHref={back}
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
  return (
    <VisaCheckHome
      // remount once the starting passport is known; a passport from the URL stays mounted
      key={search.passport ? "url" : (passport ?? "none")}
      passport={passport}
      onSubmit={submit}
      onPassportChange={(code) => {
        remember(code);
        showList(code, view);
      }}
      view={view}
      onViewChange={(next) => showList(passport, next)}
    />
  );
}
