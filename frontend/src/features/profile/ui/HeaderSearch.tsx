"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useCountries } from "@/shared/api/countries";
import { CountryFlag } from "@/shared/ui/CountryFlag";
import { Dropdown } from "@/shared/ui/Dropdown";
import { CloseIcon, SearchIcon } from "@/shared/ui/icons";
import { Bone, SkeletonGroup } from "@/shared/ui/states";
import { useSearchPeople } from "../api/people";
import { Avatar } from "./PeopleParts";
import styles from "./headerSearch.module.css";

const LIMIT = 5;

/**
 * Search in the top bar: the icon opens a field in place, results (travellers and countries)
 * drop down under it. Esc or a click elsewhere closes it.
 */
export function HeaderSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  // search after a short pause in typing
  useEffect(() => {
    const timer = setTimeout(() => setQ(value.trim()), 200);
    return () => clearTimeout(timer);
  }, [value]);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  const close = (returnFocus = false) => {
    setOpen(false);
    setValue("");
    setQ("");
    if (returnFocus) requestAnimationFrame(() => toggle.current?.focus());
  };

  const people = useSearchPeople(q);
  const countries = useCountries();
  const needle = q.toLowerCase();
  const countryHits =
    needle.length >= 2
      ? (countries.data ?? []).filter((c) => c.name.toLowerCase().includes(needle)).slice(0, LIMIT)
      : [];
  const personHits = (people.data ?? []).slice(0, LIMIT);
  const hrefs = [
    ...personHits.map((p) => (p.relation.is_me ? "/u/me" : `/u/${p.username}`)),
    ...countryHits.map((c) => `/visa-check?to=${c.code}`),
  ];

  const go = (href: string) => {
    close();
    router.push(href);
  };

  const onInputKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close(true);
    } else if (e.key === "Enter" && hrefs[0]) {
      e.preventDefault();
      go(hrefs[0]);
    } else if (e.key === "ArrowDown") {
      const first = document.querySelector<HTMLElement>("#header-search-results a");
      if (first) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  // arrow keys move between results; Esc goes back to the field
  const onListKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const links = [...document.querySelectorAll<HTMLElement>("#header-search-results a")];
    const i = links.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown" && i < links.length - 1) {
      e.preventDefault();
      links[i + 1]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      (i > 0 ? links[i - 1] : input.current)?.focus();
    }
  };

  if (!open) {
    return (
      <button
        ref={toggle}
        type="button"
        aria-label="Search"
        aria-expanded={false}
        className={styles.toggle}
        onClick={() => setOpen(true)}
      >
        <SearchIcon size={18} />
      </button>
    );
  }

  const showResults = q.length >= 2;

  return (
    <div ref={box} className={styles.box}>
      <SearchIcon size={16} className={styles.lead} />
      <input
        ref={input}
        type="search"
        aria-label="Search travellers and countries"
        aria-controls="header-search-results"
        placeholder="Search travellers or countries"
        className={styles.input}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={onInputKey}
        onBlur={(e) => {
          // leaving an empty field folds it back into the icon
          const to = e.relatedTarget as Node | null;
          const inResults =
            !!to && !!document.getElementById("header-search-results")?.contains(to);
          if (!value && !inResults && !box.current?.contains(to)) close();
        }}
      />
      <button
        type="button"
        aria-label="Close search"
        className={styles.clear}
        onClick={() => close(true)}
      >
        <CloseIcon size={14} />
      </button>

      <Dropdown
        open={showResults}
        onClose={(returnFocus) => (returnFocus ? input.current?.focus() : close())}
        anchors={[box]}
        label="Search results"
        id="header-search-results"
        minWidth={360}
        maxHeight={480}
      >
        <div className={styles.results} onKeyDown={onListKey}>
          <section aria-labelledby="hs-people">
            <h2 id="hs-people" className={styles.heading}>
              Travellers
            </h2>
            {people.isPending ? (
              <SkeletonGroup label="Searching travellers…">
                <div className={styles.row}>
                  <Bone width={32} height={32} />
                  <Bone width="45%" height={12} />
                </div>
              </SkeletonGroup>
            ) : people.isError ? (
              <p className={styles.empty}>{people.error.message}</p>
            ) : personHits.length === 0 ? (
              <p className={styles.empty}>No travellers match “{q}”.</p>
            ) : (
              <ul className={styles.list}>
                {personHits.map((p) => (
                  <li key={p.username}>
                    <Link
                      href={p.relation.is_me ? "/u/me" : `/u/${p.username}`}
                      className={styles.row}
                      onClick={() => close()}
                    >
                      <Avatar name={p.name} username={p.username} size={32} photo={p.avatar_url} />
                      <span className={styles.text}>
                        <span className={styles.name}>{p.name}</span>
                        <span className={styles.meta}>
                          @{p.username}
                          {p.location ? ` · ${p.location}` : ""}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="hs-countries">
            <h2 id="hs-countries" className={styles.heading}>
              Countries
            </h2>
            {countryHits.length === 0 ? (
              <p className={styles.empty}>No countries match “{q}”.</p>
            ) : (
              <ul className={styles.list}>
                {countryHits.map((c) => (
                  <li key={c.code}>
                    <Link
                      href={`/visa-check?to=${c.code}`}
                      className={styles.row}
                      onClick={() => close()}
                    >
                      <CountryFlag code={c.code} width={28} />
                      <span className={styles.text}>
                        <span className={styles.name}>{c.name}</span>
                        <span className={styles.meta}>Visa rules for your passport</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </Dropdown>
    </div>
  );
}
