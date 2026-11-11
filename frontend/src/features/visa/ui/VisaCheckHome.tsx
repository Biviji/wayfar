"use client";

import Link from "next/link";
import { useState } from "react";
import { useWatch } from "react-hook-form";
import { useCountries } from "@/shared/api/countries";
import { useStoredString, writeStored } from "@/shared/lib/hooks";
import { CountryFlag } from "@/shared/ui/CountryFlag";
import { SlidingIndicator } from "@/shared/ui/SlidingIndicator";
import { useDestinations, type DestinationStatus } from "../api/visa";
import { formatDatasetDate, visaDataset } from "../model/dataset";
import { searchHref, type VisaSearch } from "../model/search";
import {
  POPULAR_DESTINATIONS,
  STATUS,
  statusPill,
  TONE_COLORS,
  type StatusTone,
} from "../model/status";
import { ArrowRightIcon, ChevronRightIcon, GridIcon, InfoIcon, ListIcon, ToneIcon } from "./icons";
import { useVisaSearchForm, VisaSearchForm } from "./VisaSearchForm";
import styles from "./visaHome.module.css";

interface VisaCheckHomeProps {
  /** Passport to start with (from the URL, the travel profile or the last visit). */
  passport: string | null;
  onSubmit: (values: VisaSearch) => void;
  onPassportChange?: (code: string | null) => void;
}

type Filter = "all" | Exclude<StatusTone, "neutral">;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All destinations" },
  { id: "success", label: "Visa-free" },
  { id: "info", label: "Visa on arrival" },
  { id: "violet", label: "e-Visa" },
  { id: "danger", label: "Visa required" },
];

/** How many rows the list shows before "Show all". */
const LIST_PAGE = 30;

const toneOf = (d: DestinationStatus | undefined): StatusTone =>
  d?.status ? STATUS[d.status].tone : "neutral";

/**
 * Visa check home: one search row (passport → destination → optional dates), then every
 * destination for that passport in one filterable list, and a legend of what the types mean.
 */
export function VisaCheckHome({ passport, onSubmit, onPassportChange }: VisaCheckHomeProps) {
  const form = useVisaSearchForm({ passport });
  const { setValue, handleSubmit, setFocus, control } = form;
  const currentPassport = useWatch({ control, name: "passport" }) || null;
  const [filter, setFilter] = useState<Filter>("all");

  function pick(code: string) {
    setValue("destination", code, { shouldValidate: true });
    // with a passport this goes straight to the result; without, it asks for the passport
    void handleSubmit(onSubmit, (errors) => {
      if (errors.passport) setFocus("passport");
    })();
  }

  return (
    <>
      <header className={styles.head}>
        <h1 className={styles.title}>Visa requirements</h1>
        <p className={styles.subtitle}>
          Check entry, visa and stay rules for any country based on your passport.
        </p>
      </header>

      <section className={styles.searchCard} aria-label="Check a destination">
        <VisaSearchForm
          form={form}
          onSubmit={onSubmit}
          onPassportChange={onPassportChange}
          variant="home"
        />
      </section>

      <Explore
        passport={currentPassport}
        filter={filter}
        onFilter={setFilter}
        onPick={pick}
        onChoosePassport={() => setFocus("passport")}
      />
    </>
  );
}

type Sort = "popular" | "name" | "stay";
type View = "grid" | "list";
const VIEW_KEY = "wayfar:visa-view";

const SORTS: { id: Sort; label: string }[] = [
  { id: "popular", label: "Popular" },
  { id: "name", label: "Name A–Z" },
  { id: "stay", label: "Longest stay" },
];
const POPULAR_RANK = new Map(POPULAR_DESTINATIONS.map((c, i) => [c, i]));

interface Row {
  code: string;
  name: string;
  status: DestinationStatus | undefined;
}

function sortRows(rows: Row[], sort: Sort): Row[] {
  const byName = (a: Row, b: Row) => a.name.localeCompare(b.name);
  const sorted = [...rows];
  if (sort === "name") return sorted.sort(byName);
  if (sort === "stay")
    return sorted.sort(
      (a, b) => (b.status?.max_stay_days ?? -1) - (a.status?.max_stay_days ?? -1) || byName(a, b),
    );
  const rank = (r: Row) => POPULAR_RANK.get(r.code) ?? Infinity;
  return sorted.sort((a, b) => rank(a) - rank(b) || byName(a, b));
}

/**
 * Every destination in one list, for the chosen passport: filter by visa type (tabs with
 * counts), find by name, keep only officially confirmed rules, sort.
 */
function Explore({
  passport,
  filter,
  onFilter,
  onPick,
  onChoosePassport,
}: {
  passport: string | null;
  filter: Filter;
  onFilter: (f: Filter) => void;
  onPick: (code: string) => void;
  onChoosePassport: () => void;
}) {
  const countries = useCountries();
  const statuses = useDestinations(passport);
  const [sort, setSort] = useState<Sort>("popular");
  const [officialOnly, setOfficialOnly] = useState(false);
  const [expanded, setExpanded] = useState(false);
  // grid or list: a per-browser preference
  const stored = useStoredString("local", VIEW_KEY);
  const view: View = stored === "list" ? "list" : "grid";
  const setView = (v: View) => writeStored("local", VIEW_KEY, v);

  const byCode = new Map(statuses.data?.map((d) => [d.code, d]));
  const all: Row[] = (countries.data ?? [])
    .filter((c) => c.code !== passport)
    .map((c) => ({ code: c.code, name: c.name, status: byCode.get(c.code) }));
  const active: Filter = passport ? filter : "all";

  // counts follow the "official only" switch, so they always add up
  const base = all.filter((r) => !officialOnly || r.status?.verified);
  const counts = Object.fromEntries(
    FILTERS.map((f) => [
      f.id,
      f.id === "all" ? base.length : base.filter((r) => toneOf(r.status) === f.id).length,
    ]),
  ) as Record<Filter, number>;
  const found = sortRows(
    base.filter((r) => active === "all" || toneOf(r.status) === active),
    sort,
  );
  const shown = expanded ? found : found.slice(0, LIST_PAGE);
  const loading = countries.isPending || (!!passport && statuses.isPending);
  const error = countries.error?.message ?? (statuses.isError ? statuses.error.message : null);
  const filterLabel = FILTERS.find((f) => f.id === active)!.label;
  const narrowed = officialOnly || active !== "all";

  return (
    <div className={styles.columns}>
      <section className={styles.main} aria-labelledby="vc-explore">
        <div className={styles.exploreHead}>
          <h2 id="vc-explore" className={styles.h2}>
            Explore destinations
          </h2>
          <p className={styles.note}>
            <InfoIcon size={14} />
            {passport ? (
              <>
                Requirements for your passport · data as of{" "}
                {formatDatasetDate(visaDataset.generated)}
              </>
            ) : (
              "Requirements depend on your passport."
            )}
          </p>
        </div>

        <div className={styles.filterBar}>
          <div className={styles.chips} role="group" aria-label="Filter by visa type">
            <SlidingIndicator variant="solid" />
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={styles.chip}
                data-active={active === f.id}
                aria-pressed={active === f.id}
                aria-controls="vc-destinations"
                disabled={!passport && f.id !== "all"}
                title={
                  !passport && f.id !== "all"
                    ? "Choose your passport first"
                    : passport && !loading
                      ? `${counts[f.id]} ${counts[f.id] === 1 ? "country" : "countries"}`
                      : undefined
                }
                onClick={() => onFilter(f.id)}
              >
                {f.id !== "all" ? (
                  <span className={styles.chipIcon} style={{ color: TONE_COLORS[f.id].fg }}>
                    <ToneIcon tone={f.id} size={15} />
                  </span>
                ) : null}
                <span className={styles.chipLabel}>{f.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className={styles.subBar}>
          <p className={styles.resultCount} aria-live="polite">
            {loading
              ? "Loading destinations…"
              : `${found.length} ${found.length === 1 ? "country" : "countries"}`}
            {narrowed && !loading ? (
              <button
                type="button"
                className={styles.clear}
                onClick={() => {
                  setOfficialOnly(false);
                  onFilter("all");
                }}
              >
                Clear filters
              </button>
            ) : null}
          </p>
          <div className={styles.controls}>
            {passport ? (
              <button
                type="button"
                role="switch"
                aria-checked={officialOnly}
                className={styles.switch}
                title="Show only rules checked against an official government source"
                onClick={() => setOfficialOnly((v) => !v)}
              >
                <span className={styles.switchTrack} aria-hidden="true">
                  <span className={styles.switchKnob} />
                </span>
                Official source only
              </button>
            ) : null}
            <div className={styles.barEnd}>
              <label className={styles.sort}>
                <span className={styles.sortLabel}>Sort by:</span>
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                  {SORTS.filter((s) => passport || s.id !== "stay").map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className={styles.views} role="group" aria-label="Show destinations as">
                <SlidingIndicator variant="pill" />
                <button
                  type="button"
                  className={styles.viewButton}
                  data-active={view === "grid"}
                  aria-pressed={view === "grid"}
                  aria-label="Grid"
                  title="Grid"
                  onClick={() => setView("grid")}
                >
                  <GridIcon size={16} />
                </button>
                <button
                  type="button"
                  className={styles.viewButton}
                  data-active={view === "list"}
                  aria-pressed={view === "list"}
                  aria-label="List"
                  title="List"
                  onClick={() => setView("list")}
                >
                  <ListIcon size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {!passport ? (
          <div className={styles.passportPrompt}>
            <span>
              <strong>Choose your passport</strong> to see the visa status of every country and
              filter by visa type.
            </span>
            <button type="button" className={styles.linkButton} onClick={onChoosePassport}>
              Choose passport <ArrowRightIcon size={14} />
            </button>
          </div>
        ) : null}

        <div
          id="vc-destinations"
          role="region"
          aria-label={filterLabel}
          key={`${active}-${view}`}
          className={styles.results}
        >
          {error ? (
            <p role="alert" className={styles.empty}>
              {error}
            </p>
          ) : loading ? (
            <ul className={styles.list} data-view={view} aria-hidden="true">
              {Array.from({ length: 9 }, (_, i) => (
                <li key={i} className={styles.rowSkeleton} data-view={view} />
              ))}
            </ul>
          ) : found.length === 0 ? (
            <div className={styles.emptyBox}>
              <p className={styles.empty}>
                No countries here
                {active !== "all" ? ` in ${filterLabel}` : ""}
                {officialOnly ? " with an official source" : ""}.
              </p>
            </div>
          ) : (
            <>
              <ul className={styles.list} data-view={view}>
                {shown.map((r) => (
                  <li key={r.code}>
                    <Destination row={r} passport={passport} view={view} onPick={onPick} />
                  </li>
                ))}
              </ul>
              {shown.length < found.length ? (
                <button type="button" className={styles.more} onClick={() => setExpanded(true)}>
                  Show all {found.length} countries
                </button>
              ) : null}
            </>
          )}
        </div>
      </section>
      <ResultsLegend />
    </div>
  );
}

function Destination({
  row,
  passport,
  view,
  onPick,
}: {
  row: Row;
  passport: string | null;
  view: View;
  onPick: (code: string) => void;
}) {
  const pill = statusPill(row.status?.status, row.status?.max_stay_days);
  const tone = TONE_COLORS[pill.tone];
  const unconfirmed = !!passport && !!row.status?.status && !row.status.verified;
  const status = passport ? (
    <span className={styles.pill} style={{ background: tone.bg, color: tone.fg }}>
      <ToneIcon tone={pill.tone} size={12} />
      {pill.text}
    </span>
  ) : null;
  const name = (
    <span className={styles.nameText} title={row.name}>
      {row.name}
    </span>
  );
  const note = unconfirmed ? (
    <span className={styles.unconfirmed} title="Not yet checked against an official source">
      Unconfirmed
    </span>
  ) : null;

  const content =
    view === "grid" ? (
      <>
        <span className={styles.tileTop}>
          <CountryFlag code={row.code} width={30} />
          <ChevronRightIcon />
        </span>
        {name}
        {status ?? <span className={styles.unconfirmed}>See the rules</span>}
        {note}
      </>
    ) : (
      <>
        <CountryFlag code={row.code} width={24} />
        <span className={styles.rowName}>
          {name}
          {note}
        </span>
        {status}
        <ChevronRightIcon />
      </>
    );
  const className = view === "grid" ? styles.tile : styles.row;
  // with a passport it opens the result; without, picking it asks for the passport
  return passport ? (
    <Link href={searchHref({ passport, destination: row.code })} className={className}>
      {content}
    </Link>
  ) : (
    <button type="button" className={className} onClick={() => onPick(row.code)}>
      {content}
    </button>
  );
}

const LEGEND: { tone: StatusTone; title: string; text: string }[] = [
  {
    tone: "success",
    title: "Visa-free",
    text: "You can enter the country without a visa for a limited period.",
  },
  {
    tone: "info",
    title: "Visa on arrival",
    text: "You get a visa at the airport or border when you arrive.",
  },
  {
    tone: "violet",
    title: "e-Visa",
    text: "Apply for a visa online before your trip (usually a few days).",
  },
  {
    tone: "danger",
    title: "Visa required",
    text: "Apply at an embassy or visa centre before travelling.",
  },
  {
    tone: "neutral",
    title: "No data",
    text: "We don't have reliable information for this country yet.",
  },
];

function ResultsLegend() {
  return (
    <aside className={styles.legend} aria-labelledby="vc-legend">
      <h2 id="vc-legend" className={styles.legendHeading}>
        Understanding visa types
      </h2>
      <ul className={styles.legendList}>
        {LEGEND.map((l) => (
          <li key={l.tone} className={styles.legendRow}>
            <span
              className={styles.legendIcon}
              style={{ background: TONE_COLORS[l.tone].bg, color: TONE_COLORS[l.tone].fg }}
            >
              {l.tone === "neutral" ? <InfoIcon size={16} /> : <ToneIcon tone={l.tone} size={16} />}
            </span>
            <span className={styles.legendText}>
              <span className={styles.legendTitle}>{l.title}</span>
              <span className={styles.legendBody}>{l.text}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className={styles.legendFoot}>Final entry decisions are made by border officials.</p>
    </aside>
  );
}
