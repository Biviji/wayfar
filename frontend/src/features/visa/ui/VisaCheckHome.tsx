"use client";

import Link from "next/link";
import { useState } from "react";
import { useWatch } from "react-hook-form";
import { useCountries } from "@/shared/api/countries";
import { CountryFlag } from "@/shared/ui/CountryFlag";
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
import {
  BoltIcon,
  CalendarIcon,
  ChevronRightIcon,
  DocIcon,
  InfoIcon,
  MapIcon,
  PlaneIcon,
  SearchIcon,
  ShieldIcon,
  ToneIcon,
} from "./icons";
import { useVisaSearchForm, VisaSearchForm } from "./VisaSearchForm";
import { SlidingIndicator } from "@/shared/ui/SlidingIndicator";
import styles from "./visaHome.module.css";

interface VisaCheckHomeProps {
  /** Passport to start with (from the URL, the travel profile or the last visit). */
  passport: string | null;
  onSubmit: (values: VisaSearch) => void;
  onPassportChange?: (code: string | null) => void;
}

type Filter = "all" | Exclude<StatusTone, "neutral">;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "success", label: "Visa-free" },
  { id: "info", label: "Visa on arrival" },
  { id: "violet", label: "e-Visa" },
  { id: "danger", label: "Visa required" },
];

const toneOf = (d: DestinationStatus | undefined): StatusTone =>
  d?.status ? STATUS[d.status].tone : "neutral";

/** Visa check home: hero, search card with two tabs, destinations and the legend. */
export function VisaCheckHome({ passport, onSubmit, onPassportChange }: VisaCheckHomeProps) {
  const form = useVisaSearchForm({ passport });
  const { setValue, handleSubmit, setFocus, control } = form;
  const currentPassport = useWatch({ control, name: "passport" }) || null;
  const [tab, setTab] = useState<"check" | "browse">("check");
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
      <section className={styles.hero} aria-labelledby="vc-title">
        <div className={styles.heroText}>
          <span className={styles.eyebrow}>
            <ShieldIcon size={15} />
            Travel requirements
          </span>
          <h1 id="vc-title" className={styles.title}>
            Visa check
          </h1>
          <p className={styles.subtitle}>
            Check visa requirements for any country with your passport.
          </p>
          <ul className={styles.features}>
            <li>
              <ShieldIcon size={16} /> Visa rules
            </li>
            <li>
              <CalendarIcon size={16} /> Stay duration
            </li>
            <li>
              <DocIcon size={16} /> Required documents
            </li>
            <li>
              <BoltIcon size={16} /> Data as of {formatDatasetDate(visaDataset.generated)}
            </li>
          </ul>
        </div>
      </section>

      <div className={styles.searchCard}>
        <div role="tablist" aria-label="How to check" className={styles.tabs}>
          <SlidingIndicator variant="pill" />
          <button
            type="button"
            role="tab"
            id="vc-tab-check"
            aria-selected={tab === "check"}
            aria-controls="vc-panel"
            className={styles.tab}
            onClick={() => setTab("check")}
          >
            <PlaneIcon size={16} /> Check visa
          </button>
          <button
            type="button"
            role="tab"
            id="vc-tab-browse"
            aria-selected={tab === "browse"}
            aria-controls="vc-panel"
            className={styles.tab}
            onClick={() => setTab("browse")}
          >
            <MapIcon size={16} /> Check by destination
          </button>
        </div>
        <div
          id="vc-panel"
          role="tabpanel"
          aria-labelledby={tab === "check" ? "vc-tab-check" : "vc-tab-browse"}
        >
          <VisaSearchForm
            form={form}
            onSubmit={onSubmit}
            onPassportChange={onPassportChange}
            variant={tab === "check" ? "home" : "passport"}
          />
        </div>
      </div>

      <div className={styles.columns}>
        {tab === "check" ? (
          <PopularDestinations
            passport={currentPassport}
            filter={filter}
            onFilter={setFilter}
            onPick={pick}
          />
        ) : (
          <AllDestinations
            passport={currentPassport}
            filter={filter}
            onFilter={setFilter}
            onChoosePassport={() => setFocus("passport")}
          />
        )}
        <ResultsLegend />
      </div>
    </>
  );
}

function Filters({
  value,
  onChange,
  disabled,
}: {
  value: Filter;
  onChange: (f: Filter) => void;
  disabled: boolean;
}) {
  return (
    <div className={styles.filters} role="group" aria-label="Filter by visa status">
      {FILTERS.map((f) => (
        <button
          key={f.id}
          type="button"
          className={styles.chip}
          aria-pressed={value === f.id}
          disabled={disabled && f.id !== "all"}
          title={disabled && f.id !== "all" ? "Choose your passport first" : undefined}
          onClick={() => onChange(f.id)}
        >
          {f.label}
        </button>
      ))}
    </div>
  );
}

function StatusPill({
  d,
  pending,
  short,
}: {
  d: DestinationStatus | undefined;
  pending?: boolean;
  /** Cards show only the status ("Visa-free"); lists add the stay. */
  short?: boolean;
}) {
  const pill = pending
    ? { text: "Checking…", tone: "neutral" as const }
    : statusPill(d?.status, short ? null : d?.max_stay_days);
  const tone = TONE_COLORS[pill.tone];
  return (
    <span className={styles.pill} style={{ background: tone.bg, color: tone.fg }}>
      {pending ? null : <ToneIcon tone={pill.tone} size={12} />}
      {pill.text}
    </span>
  );
}

function PopularDestinations({
  passport,
  filter,
  onFilter,
  onPick,
}: {
  passport: string | null;
  filter: Filter;
  onFilter: (f: Filter) => void;
  onPick: (code: string) => void;
}) {
  const countries = useCountries();
  const statuses = useDestinations(passport);
  const names = new Map(countries.data?.map((c) => [c.code, c.name]));
  const byCode = new Map(statuses.data?.map((d) => [d.code, d]));
  const active: Filter = passport ? filter : "all";
  const shown = POPULAR_DESTINATIONS.filter(
    (code) => active === "all" || toneOf(byCode.get(code)) === active,
  );

  return (
    <section className={styles.main} aria-labelledby="vc-popular">
      <div className={styles.sectionHead}>
        <h2 id="vc-popular" className={styles.h2}>
          Popular destinations
        </h2>
        <Filters value={active} onChange={onFilter} disabled={!passport} />
      </div>
      {shown.length === 0 ? (
        <p className={styles.empty}>None of these destinations match this filter.</p>
      ) : (
        <div className={styles.grid}>
          {shown.map((code) => {
            const name = names.get(code) ?? code;
            return (
              <button key={code} type="button" className={styles.card} onClick={() => onPick(code)}>
                {/* eslint-disable-next-line @next/next/no-img-element -- small static photo */}
                <img
                  src={`/images/visa/${code.toLowerCase()}.jpg`}
                  alt=""
                  className={styles.photo}
                  loading="lazy"
                />
                <span className={styles.cardBody}>
                  <span className={styles.cardName}>
                    <CountryFlag code={code} width={22} />
                    <span className={styles.nameText}>{name}</span>
                    <ChevronRightIcon />
                  </span>
                  {passport ? (
                    <StatusPill d={byCode.get(code)} pending={statuses.isPending} short />
                  ) : (
                    <span className={styles.pill} data-tone="neutral">
                      Choose your passport
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

function AllDestinations({
  passport,
  filter,
  onFilter,
  onChoosePassport,
}: {
  passport: string | null;
  filter: Filter;
  onFilter: (f: Filter) => void;
  onChoosePassport: () => void;
}) {
  const statuses = useDestinations(passport);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const rows = (statuses.data ?? []).filter(
    (d) =>
      d.code !== passport &&
      (filter === "all" || toneOf(d) === filter) &&
      (!q || d.name.toLowerCase().includes(q)),
  );

  return (
    <section className={styles.main} aria-labelledby="vc-all">
      <div className={styles.sectionHead}>
        <h2 id="vc-all" className={styles.h2}>
          All destinations
        </h2>
        <Filters value={passport ? filter : "all"} onChange={onFilter} disabled={!passport} />
      </div>
      {!passport ? (
        <div className={styles.emptyBox}>
          <p className={styles.empty}>
            Choose your passport to see the visa status of every country.
          </p>
          <button type="button" className={styles.linkButton} onClick={onChoosePassport}>
            Choose your passport
          </button>
        </div>
      ) : statuses.isPending ? (
        <p className={styles.empty}>Loading destinations…</p>
      ) : statuses.isError ? (
        <p role="alert" className={styles.empty}>
          {statuses.error.message}
        </p>
      ) : (
        <>
          <div className={styles.filterBox}>
            <SearchIcon size={15} />
            <input
              aria-label="Filter destinations"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter destinations"
              className={styles.filterInput}
            />
          </div>
          <p className={styles.count} aria-live="polite">
            {rows.length} {rows.length === 1 ? "destination" : "destinations"}
          </p>
          <ul className={styles.list}>
            {rows.map((d) => (
              <li key={d.code}>
                <Link href={searchHref({ passport, destination: d.code })} className={styles.row}>
                  <CountryFlag code={d.code} width={24} />
                  <span className={styles.nameText}>{d.name}</span>
                  <StatusPill d={d} />
                  <ChevronRightIcon />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

const LEGEND: { tone: StatusTone; title: string; text: string }[] = [
  {
    tone: "success",
    title: "Visa-free",
    text: "No visa needed. You can enter the country with your passport.",
  },
  {
    tone: "info",
    title: "Visa on arrival",
    text: "Get a visa at the airport or border when you arrive.",
  },
  {
    tone: "violet",
    title: "e-Visa",
    text: "Apply online before your trip. Usually takes a few days.",
  },
  {
    tone: "danger",
    title: "Visa required",
    text: "Apply for a visa at an embassy or visa centre before travelling.",
  },
];

function ResultsLegend() {
  return (
    <aside className={styles.legend} aria-labelledby="vc-legend">
      <h2 id="vc-legend" className={styles.h2}>
        What the results mean
      </h2>
      {LEGEND.map((l) => (
        <div key={l.tone} className={styles.legendRow}>
          <span
            className={styles.legendIcon}
            style={{ background: TONE_COLORS[l.tone].bg, color: TONE_COLORS[l.tone].fg }}
          >
            <ToneIcon tone={l.tone} size={18} />
          </span>
          <span className={styles.legendText}>
            <span className={styles.legendTitle}>{l.title}</span>
            <span className={styles.legendBody}>{l.text}</span>
          </span>
        </div>
      ))}
      <div className={styles.legendRow}>
        <span className={styles.legendIcon} data-tone="neutral">
          <InfoIcon size={18} />
        </span>
        <span className={styles.legendText}>
          <span className={styles.legendTitle}>No data</span>
          <span className={styles.legendBody}>
            We don&apos;t have reliable information yet. Check official sources.
          </span>
        </span>
      </div>
    </aside>
  );
}
