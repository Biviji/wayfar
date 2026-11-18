"use client";

import Link from "next/link";
import { useState } from "react";
import { CountryFlag } from "@/shared/ui/CountryFlag";
import { AlertIcon, Bone, SkeletonGroup } from "@/shared/ui/states";
import { GlobeIcon } from "./peopleIcons";
import { useProfileCountries, type CountryVisit } from "../api/people";
import styles from "./people.module.css";

type Show = "visited" | "want";

const monthYear = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { month: "short", year: "numeric" });

/** "1 trip · Oct 2025", "3 trips · last Apr 2025"; for plans "Trip in Dec 2026"… */
function line(c: CountryVisit, show: Show) {
  const when = monthYear(c.when);
  if (show === "want") return c.trips === 1 ? `Trip in ${when}` : `${c.trips} trips · next ${when}`;
  return c.trips === 1 ? `1 trip · ${when}` : `${c.trips} trips · last ${when}`;
}

/** Board PublicProfileCountries: the countries of the trips this viewer can see, by region. */
export function CountriesTab({
  base,
  username,
  firstName,
  isMine,
}: {
  /** The profile's address: a country opens its trips at `${base}?country=XX`. */
  base: string;
  username: string;
  firstName: string;
  isMine: boolean;
}) {
  const query = useProfileCountries(username);
  const [chosen, setChosen] = useState<Show>("visited");

  if (query.isPending) {
    return (
      <SkeletonGroup label="Loading countries…">
        <div className={styles.countries}>
          <Bone width={200} height={20} />
          <div className={styles.countryStats}>
            {[0, 1, 2].map((i) => (
              <div key={i} className={`${styles.card} ${styles.countryStat}`}>
                <Bone width={40} height={22} />
                <Bone width={110} height={12} />
              </div>
            ))}
          </div>
          <div className={`${styles.card} ${styles.region}`}>
            <Bone width={80} height={16} />
            <Bone width="100%" height={46} />
          </div>
        </div>
      </SkeletonGroup>
    );
  }
  if (query.isError) {
    return (
      <section className={styles.empty} role="alert">
        <span className={styles.emptyIcon}>
          <AlertIcon size={20} />
        </span>
        <h2 className={styles.emptyTitle}>We couldn&apos;t load the countries</h2>
        <p className={styles.emptyText}>{query.error.message}</p>
        <button type="button" className={styles.more} onClick={() => void query.refetch()}>
          Try again
        </button>
      </section>
    );
  }

  const data = query.data;
  // nothing visited yet but trips planned: open on the plans
  const show: Show = data.visited.length === 0 && data.want.length > 0 ? "want" : chosen;
  const list = show === "visited" ? data.visited : data.want;

  if (data.visited.length === 0 && data.want.length === 0) {
    return (
      <section className={styles.empty} aria-live="polite">
        <span className={styles.emptyIcon}>
          <GlobeIcon size={20} />
        </span>
        <h2 className={styles.emptyTitle}>No countries yet</h2>
        <p className={styles.emptyText}>
          {isMine
            ? "Countries are added from finished trips, so the map fills up as you travel."
            : `Countries from trips ${firstName} shares will appear here.`}
        </p>
      </section>
    );
  }

  // regions in the order of their first country (the latest visit, or the next trip)
  const regions = new Map<string, CountryVisit[]>();
  for (const c of list) regions.set(c.region, [...(regions.get(c.region) ?? []), c]);
  const share = Math.round((data.visited.length / data.of) * 100);
  const regionCount = new Set(data.visited.map((c) => c.region)).size;
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  return (
    <div className={styles.countries}>
      <div className={styles.countriesHead}>
        <h2 className={styles.countriesTitle}>
          {show === "visited"
            ? `${count(data.visited.length, "country", "countries")} visited`
            : `${count(data.want.length, "country", "countries")} to go to`}
        </h2>
        <div className={styles.countryChips} role="group" aria-label="Show countries">
          {(
            [
              ["visited", `Visited · ${data.visited.length}`],
              ["want", `Want to go · ${data.want.length}`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={styles.countryChip}
              aria-pressed={show === id}
              onClick={() => setChosen(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {show === "visited" ? (
        <dl className={styles.countryStats}>
          <div className={`${styles.card} ${styles.countryStat}`}>
            <dt>
              of {data.of} countries · {share < 1 && data.visited.length ? "<1" : share}%
            </dt>
            <dd>{data.visited.length}</dd>
          </div>
          <div className={`${styles.card} ${styles.countryStat}`}>
            <dt>{regionCount === 1 ? "region" : "regions"}</dt>
            <dd>{regionCount}</dd>
          </div>
          <div className={`${styles.card} ${styles.countryStat}`}>
            <dt>{data.days === 1 ? "day travelling" : "days travelling"}</dt>
            <dd>{data.days}</dd>
          </div>
        </dl>
      ) : null}

      {list.length === 0 ? (
        <section className={styles.empty} aria-live="polite">
          <span className={styles.emptyIcon}>
            <GlobeIcon size={20} />
          </span>
          <h2 className={styles.emptyTitle}>
            {show === "want" ? "No trips planned yet" : "No finished trips yet"}
          </h2>
          <p className={styles.emptyText}>
            {show === "want"
              ? "Countries of coming trips appear here."
              : "Countries are added from finished trips."}
          </p>
        </section>
      ) : (
        [...regions].map(([region, items]) => (
          <section
            key={region}
            className={`${styles.card} ${styles.region}`}
            aria-labelledby={`region-${region}`}
          >
            <div className={styles.regionHead}>
              <h3 id={`region-${region}`} className={styles.regionName}>
                {region}
              </h3>
              <span className={styles.regionCount}>
                {count(items.length, "country", "countries")}
              </span>
            </div>
            <ul className={styles.countryGrid}>
              {items.map((c) => (
                <li key={c.code}>
                  <Link
                    href={`${base}?country=${c.code}`}
                    className={styles.countryTile}
                    aria-label={`${c.name}: ${line(c, show)}. See the trips`}
                  >
                    <CountryFlag code={c.code} width={30} />
                    <span className={styles.countryText}>
                      <span className={styles.countryName}>{c.name}</span>
                      <span className={styles.countryMeta}>{line(c, show)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
