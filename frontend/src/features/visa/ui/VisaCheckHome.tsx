"use client";

import Link from "next/link";
import { useState } from "react";
import { useWatch } from "react-hook-form";
import { useCountries } from "@/shared/api/countries";
import { CountryFlag } from "@/shared/ui/CountryFlag";
import { SlidingIndicator } from "@/shared/ui/SlidingIndicator";
import { useDestinations, type DestinationStatus } from "../api/visa";
import { formatDatasetDate, visaDataset } from "../model/dataset";
import { searchHref, type VisaSearch } from "../model/search";
import {
  formatStay,
  POPULAR_DESTINATIONS,
  STATUS,
  statusPill,
  TONE_COLORS,
  type StatusTone,
} from "../model/status";
import { ArrowRightIcon, ChevronRightIcon, InfoIcon, SearchIcon, ToneIcon } from "./icons";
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

/** How many rows the full list shows before "Show all". */
const LIST_PAGE = 24;

const toneOf = (d: DestinationStatus | undefined): StatusTone =>
  d?.status ? STATUS[d.status].tone : "neutral";

/** One line under the country name: what the traveller can do there. */
function cardHint(d: DestinationStatus | undefined): string {
  if (!d?.status) return "No reliable data yet";
  const stay = d.max_stay_days ? `Stay up to ${formatStay(d.max_stay_days)}` : null;
  switch (STATUS[d.status].tone) {
    case "success":
      return stay ?? "No visa needed";
    case "info":
      return stay ? `Visa at the border · ${formatStay(d.max_stay_days!)}` : "Visa at the border";
    case "violet":
      return "Apply online before you go";
    case "danger":
      return d.status === "no_admission" ? "Entry not allowed" : "Apply at an embassy";
    default:
      return "No reliable data yet";
  }
}

/**
 * Visa check home: one search row (passport → destination → optional dates), then destinations
 * to explore for that passport, filtered by visa type, and a legend of what the types mean.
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
  const names = new Map(countries.data?.map((c) => [c.code, c.name]));
  const byCode = new Map(statuses.data?.map((d) => [d.code, d]));
  const active: Filter = passport ? filter : "all";
  const others = (statuses.data ?? []).filter((d) => d.code !== passport);
  const counts = Object.fromEntries(
    FILTERS.map((f) => [
      f.id,
      f.id === "all" ? others.length : others.filter((d) => toneOf(d) === f.id).length,
    ]),
  ) as Record<Filter, number>;
  const matches = (code: string) => active === "all" || toneOf(byCode.get(code)) === active;
  const popular = POPULAR_DESTINATIONS.filter((c) => c !== passport && matches(c));
  const filterLabel = FILTERS.find((f) => f.id === active)!.label;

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

        <div className={styles.tabsRow}>
          <div className={styles.tabs} role="tablist" aria-label="Filter by visa type">
            <SlidingIndicator variant="underline" />
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active === f.id}
                aria-controls="vc-destinations"
                className={styles.tab}
                disabled={!passport && f.id !== "all"}
                title={!passport && f.id !== "all" ? "Choose your passport first" : undefined}
                onClick={() => onFilter(f.id)}
              >
                {f.id !== "all" ? (
                  <span className={styles.tabDot} style={{ background: TONE_COLORS[f.id].fg }} />
                ) : null}
                {f.label}
                {passport && statuses.data ? (
                  <span className={styles.tabCount}>{counts[f.id]}</span>
                ) : null}
              </button>
            ))}
          </div>
        </div>

        <div id="vc-destinations" role="tabpanel" aria-label={filterLabel} key={active}>
          {!passport ? (
            <div className={styles.passportPrompt}>
              <span>
                <strong>Choose your passport</strong> to see which countries you can visit
                visa-free, with a visa on arrival or an e-Visa.
              </span>
              <button type="button" className={styles.linkButton} onClick={onChoosePassport}>
                Choose passport <ArrowRightIcon size={14} />
              </button>
            </div>
          ) : null}

          {popular.length > 0 ? (
            <>
              <h3 className={styles.h3}>Popular</h3>
              <ul className={styles.grid}>
                {popular.map((code) => (
                  <li key={code}>
                    <DestinationCard
                      code={code}
                      name={names.get(code) ?? code}
                      status={byCode.get(code)}
                      passport={passport}
                      pending={!!passport && statuses.isPending}
                      onPick={onPick}
                    />
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {passport ? (
            <AllCountries
              rows={others.filter((d) => matches(d.code))}
              passport={passport}
              pending={statuses.isPending}
              error={statuses.isError ? statuses.error.message : null}
              filterLabel={active === "all" ? null : filterLabel}
              onShowAll={() => onFilter("all")}
            />
          ) : null}
        </div>
      </section>
      <ResultsLegend />
    </div>
  );
}

function DestinationCard({
  code,
  name,
  status,
  passport,
  pending,
  onPick,
}: {
  code: string;
  name: string;
  status: DestinationStatus | undefined;
  passport: string | null;
  pending: boolean;
  onPick: (code: string) => void;
}) {
  const pill = statusPill(status?.status, null);
  const tone = TONE_COLORS[pill.tone];
  return (
    <button
      type="button"
      className={styles.card}
      aria-label={
        passport && !pending
          ? `${name}, ${pill.text}: ${cardHint(status).toLowerCase()}`
          : `${name}: see the visa rules`
      }
      onClick={() => onPick(code)}
    >
      <span className={styles.photoWrap}>
        {/* eslint-disable-next-line @next/next/no-img-element -- small static photo */}
        <img
          src={`/images/visa/${code.toLowerCase()}.jpg`}
          alt=""
          className={styles.photo}
          loading="lazy"
        />
        {passport && !pending ? (
          <span className={styles.badge} style={{ color: tone.fg }}>
            <ToneIcon tone={pill.tone} size={12} />
            {pill.text}
          </span>
        ) : null}
      </span>
      <span className={styles.cardBody}>
        <span className={styles.cardName}>
          <CountryFlag code={code} width={22} />
          <span className={styles.nameText}>{name}</span>
        </span>
        {passport ? (
          <span className={styles.cardHint}>{pending ? "Checking…" : cardHint(status)}</span>
        ) : null}
        {passport && status?.status && !status.verified ? (
          <span className={styles.unconfirmed} title="Not yet checked against an official source">
            <InfoIcon size={12} /> Unconfirmed
          </span>
        ) : null}
        <span className={styles.cardCta}>
          Check requirements <ArrowRightIcon size={14} />
        </span>
      </span>
    </button>
  );
}

function AllCountries({
  rows,
  passport,
  pending,
  error,
  filterLabel,
  onShowAll,
}: {
  rows: DestinationStatus[];
  passport: string;
  pending: boolean;
  error: string | null;
  filterLabel: string | null;
  onShowAll: () => void;
}) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const q = query.trim().toLowerCase();
  const found = q ? rows.filter((d) => d.name.toLowerCase().includes(q)) : rows;
  const shown = q || expanded ? found : found.slice(0, LIST_PAGE);

  return (
    <section className={styles.all} aria-labelledby="vc-all">
      <div className={styles.allHead}>
        <h3 id="vc-all" className={styles.h3}>
          {filterLabel ? `${filterLabel} countries` : "All countries"}
          {!pending && !error ? <span className={styles.h3Count}>{found.length}</span> : null}
        </h3>
        <label className={styles.filterBox}>
          <SearchIcon size={15} />
          <span className="sr-only">Find a country</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a country"
            className={styles.filterInput}
          />
        </label>
      </div>

      {pending ? (
        <p className={styles.empty}>Loading destinations…</p>
      ) : error ? (
        <p role="alert" className={styles.empty}>
          {error}
        </p>
      ) : found.length === 0 ? (
        <div className={styles.emptyBox}>
          <p className={styles.empty}>
            {q ? `No countries match “${query.trim()}”` : "No countries in this group"}
            {filterLabel ? ` in ${filterLabel}.` : "."}
          </p>
          {filterLabel ? (
            <button type="button" className={styles.linkButton} onClick={onShowAll}>
              Search all destinations
            </button>
          ) : null}
        </div>
      ) : (
        <>
          <ul className={styles.list}>
            {shown.map((d) => {
              const pill = statusPill(d.status, d.max_stay_days);
              const tone = TONE_COLORS[pill.tone];
              return (
                <li key={d.code}>
                  <Link href={searchHref({ passport, destination: d.code })} className={styles.row}>
                    <CountryFlag code={d.code} width={24} />
                    <span className={styles.nameText}>{d.name}</span>
                    <span className={styles.pill} style={{ background: tone.bg, color: tone.fg }}>
                      <ToneIcon tone={pill.tone} size={12} />
                      {pill.text}
                    </span>
                    <ChevronRightIcon />
                  </Link>
                </li>
              );
            })}
          </ul>
          {shown.length < found.length ? (
            <button type="button" className={styles.more} onClick={() => setExpanded(true)}>
              Show all {found.length} countries
            </button>
          ) : null}
        </>
      )}
    </section>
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
