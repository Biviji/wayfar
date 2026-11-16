"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useCountries } from "@/shared/api/countries";
import { CountryFlag } from "@/shared/ui/CountryFlag";
import { Bone, SkeletonGroup } from "@/shared/ui/states";
import { useSearchPeople } from "../api/people";
import { Avatar, FollowButton } from "./PeopleParts";
import { SearchIcon } from "./peopleIcons";
import styles from "./people.module.css";

/** Board Search: travellers (by name or @username) and countries (visa rules). */
export function SearchView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const q = params.get("q")?.trim() ?? "";
  const [value, setValue] = useState(q);

  // the query lives in the URL (shareable, survives reloads); typing updates it after a pause
  useEffect(() => {
    const next = value.trim();
    if (next === q) return;
    const timer = setTimeout(
      () => router.replace(next ? `${pathname}?q=${encodeURIComponent(next)}` : pathname),
      250,
    );
    return () => clearTimeout(timer);
  }, [value, q, pathname, router]);

  const people = useSearchPeople(q);
  const countries = useCountries();
  const needle = q.toLowerCase();
  const countryHits =
    needle.length >= 2
      ? (countries.data ?? []).filter((c) => c.name.toLowerCase().includes(needle)).slice(0, 8)
      : [];

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Search</h1>
      <label className={styles.search} style={{ width: "min(560px, 100%)", margin: 0 }}>
        <SearchIcon size={15} />
        <span className="sr-only">Search travellers and countries</span>
        <input
          type="search"
          autoFocus
          value={value}
          placeholder="Search travellers or countries"
          onChange={(e) => setValue(e.target.value)}
          style={{ height: 44, fontSize: 14 }}
        />
      </label>

      {q.length < 2 ? (
        <p className={styles.bioEmpty}>
          Type at least 2 letters: a traveller&apos;s name, an @username or a country.
        </p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 760 }}>
          <section
            aria-labelledby="search-people"
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            <h2 id="search-people" className={styles.sideTitle}>
              Travellers
            </h2>
            {people.isPending ? (
              <SkeletonGroup label="Searching travellers…">
                <Bone width="50%" height={12} />
              </SkeletonGroup>
            ) : people.isError ? (
              <p className={styles.bioEmpty}>{people.error.message}</p>
            ) : people.data.length === 0 ? (
              <p className={styles.bioEmpty}>No travellers match “{q}”.</p>
            ) : (
              <ul className={`${styles.card} ${styles.list}`}>
                {people.data.map((p) => (
                  <li key={p.username} className={styles.row}>
                    <Avatar name={p.name} username={p.username} size={40} photo={p.avatar_url} />
                    <div className={styles.rowText}>
                      <Link
                        href={p.relation.is_me ? "/u/me" : `/u/${p.username}`}
                        className={styles.rowName}
                      >
                        {p.name}
                      </Link>
                      <span className={styles.rowMeta}>
                        @{p.username}
                        {p.location ? ` · ${p.location}` : ""}
                      </span>
                    </div>
                    <FollowButton person={p} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="search-countries"
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            <h2 id="search-countries" className={styles.sideTitle}>
              Countries
            </h2>
            {countryHits.length === 0 ? (
              <p className={styles.bioEmpty}>No countries match “{q}”.</p>
            ) : (
              <ul className={`${styles.card} ${styles.list}`}>
                {countryHits.map((c) => (
                  <li key={c.code} className={styles.row}>
                    <CountryFlag code={c.code} width={28} />
                    <div className={styles.rowText}>
                      <Link href={`/visa-check?to=${c.code}`} className={styles.rowName}>
                        {c.name}
                      </Link>
                      <span className={styles.rowMeta}>Visa rules for your passport</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
