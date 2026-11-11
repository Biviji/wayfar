"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { useCountries, type Country } from "@/shared/api/countries";
import { CountryFlag } from "../CountryFlag";
import { Dropdown } from "../Dropdown";
import styles from "./country.module.css";

export interface CountryPickerProps {
  open: boolean;
  /** `returnFocus`: Esc was pressed, focus goes back to the field. */
  onClose: (returnFocus: boolean) => void;
  onSelect: (code: string | null) => void;
  selected: string | null;
  /** The field box the list drops down from. */
  anchor: RefObject<HTMLElement | null>;
  /** id of the dropdown, for the field's aria-controls. */
  id?: string;
  /** Accessible name of the list, e.g. "Your passport". */
  title: string;
  /** Short hint above the list. */
  subtitle?: ReactNode;
  /** Codes shown first, under `popularLabel`. */
  popular?: string[];
  popularLabel?: string;
  /** Extra content at the end of a row, e.g. a visa status pill. */
  badge?: (code: string) => ReactNode;
  /** Optional fields can be emptied again ("No country"). */
  clearable?: boolean;
}

/**
 * Board CountryPicker as a dropdown under the field: search box, matches, popular list and
 * all countries. One click (or Enter) picks a country.
 */
export function CountryPicker(props: CountryPickerProps) {
  const { open, onClose, title, anchor, id } = props;
  return (
    <Dropdown open={open} id={id} onClose={onClose} anchors={[anchor]} label={title} minWidth={380}>
      <PickerBody {...props} />
    </Dropdown>
  );
}

function PickerBody({
  onSelect,
  selected,
  subtitle,
  popular = [],
  popularLabel = "Popular",
  badge,
  clearable,
}: CountryPickerProps) {
  const countries = useCountries();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const listAreaRef = useRef<HTMLDivElement>(null);

  // open at the current choice so it is visible (only the list scrolls, never the page)
  const loaded = !countries.isPending;
  useEffect(() => {
    const area = listAreaRef.current;
    if (!loaded || !area || !selected) return;
    const row = area.querySelector<HTMLElement>(`[id$="-a-${selected}"]`);
    if (row) area.scrollTop = row.offsetTop - area.clientHeight / 2 + row.clientHeight / 2;
    // only when the list first shows, not on every pick
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  const all: Country[] = useMemo(() => countries.data ?? [], [countries.data]);
  const q = query.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!q) return [];
    const starts = all.filter(
      (c) => c.name.toLowerCase().startsWith(q) || c.code.toLowerCase() === q,
    );
    const rest = all.filter((c) => !starts.includes(c) && c.name.toLowerCase().includes(q));
    return [...starts, ...rest];
  }, [all, q]);
  const popularRows = useMemo(
    () => popular.map((code) => all.find((c) => c.code === code)).filter((c): c is Country => !!c),
    [all, popular],
  );

  // Arrow keys move through what is on screen. A country can be listed twice (popular + all),
  // so each entry also knows its section.
  const entries = q
    ? matches.map((c) => ({ c, section: "m" }))
    : [...popularRows.map((c) => ({ c, section: "p" })), ...all.map((c) => ({ c, section: "a" }))];
  const activeIndex = Math.min(active, entries.length - 1);
  const activeEntry = entries[activeIndex];
  const optionId = (code: string, section: string) => `${listId}-${section}-${code}`;

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive(Math.min(activeIndex + 1, entries.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive(Math.max(activeIndex - 1, 0));
    } else if (e.key === "Enter") {
      // never let Enter submit a surrounding form
      e.preventDefault();
      if (activeEntry) onSelect(activeEntry.c.code);
    }
  }

  // keep the highlighted row visible while using the keyboard
  function scrollIntoView(code: string, section: string) {
    requestAnimationFrame(() =>
      document.getElementById(optionId(code, section))?.scrollIntoView({ block: "nearest" }),
    );
  }

  const row = (c: Country, section: string, index: number) => {
    const isChosen = c.code === selected;
    return (
      <li
        key={`${section}-${c.code}`}
        id={optionId(c.code, section)}
        role="option"
        aria-selected={isChosen}
        className={styles.option}
        data-active={index === activeIndex || undefined}
        data-chosen={isChosen || undefined}
        onMouseMove={() => index !== activeIndex && setActive(index)}
        onClick={() => onSelect(c.code)}
      >
        <CountryFlag code={c.code} width={28} />
        <span className={styles.optionName}>{c.name}</span>
        {badge?.(c.code)}
        <span className={styles.check} aria-hidden="true">
          {isChosen ? (
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m5 12 5 5 9-10" />
            </svg>
          ) : null}
        </span>
      </li>
    );
  };

  return (
    <>
      <div className={styles.search}>
        <svg
          aria-hidden="true"
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--text-muted)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          data-autofocus
          role="combobox"
          aria-label="Search a country"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={
            activeEntry ? optionId(activeEntry.c.code, activeEntry.section) : undefined
          }
          aria-autocomplete="list"
          placeholder="Search a country"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            onKey(e);
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              const next =
                entries[
                  Math.max(
                    0,
                    Math.min(entries.length - 1, activeIndex + (e.key === "ArrowDown" ? 1 : -1)),
                  )
                ];
              if (next) scrollIntoView(next.c.code, next.section);
            }
          }}
          className={styles.searchInput}
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            className={styles.clear}
            onClick={() => setQuery("")}
          >
            <svg
              aria-hidden="true"
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        ) : null}
      </div>

      {subtitle ? <p className={styles.hint}>{subtitle}</p> : null}

      <div className={styles.listArea} ref={listAreaRef}>
        {countries.isPending ? (
          <p className={styles.sectionLabel}>Loading countries…</p>
        ) : countries.isError ? (
          <p role="alert" className={styles.sectionLabel}>
            We couldn&apos;t load the country list. Check your connection and try again.
          </p>
        ) : (
          <ul id={listId} role="listbox" aria-label="Countries" className={styles.list}>
            {q ? (
              <>
                <li role="presentation" className={styles.sectionLabel} aria-live="polite">
                  {matches.length === 0
                    ? `No country matches “${query.trim()}”`
                    : `${matches.length} match${matches.length === 1 ? "" : "es"}`}
                </li>
                {matches.map((c, i) => row(c, "m", i))}
              </>
            ) : (
              <>
                {popularRows.length ? (
                  <>
                    <li role="presentation" className={styles.sectionLabel}>
                      {popularLabel}
                    </li>
                    {popularRows.map((c, i) => row(c, "p", i))}
                    <li role="presentation" className={styles.divider} />
                  </>
                ) : null}
                <li role="presentation" className={styles.sectionLabel}>
                  All countries
                </li>
                {all.map((c, i) => row(c, "a", popularRows.length + i))}
              </>
            )}
          </ul>
        )}
      </div>

      {clearable && selected ? (
        <div className={styles.footer}>
          <button type="button" className={styles.textButton} onClick={() => onSelect(null)}>
            No country
          </button>
        </div>
      ) : null}
    </>
  );
}
