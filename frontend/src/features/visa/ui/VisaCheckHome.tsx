"use client";

import Link from "next/link";
import { useState } from "react";
import { useWatch } from "react-hook-form";
import { useCountries } from "@/shared/api/countries";
import { CountryFlag } from "@/shared/ui/CountryFlag";
import { Dialog } from "@/shared/ui/Dialog";
import { smoothly, useViewTransitionName } from "@/shared/lib/viewTransition";
import { SlidingIndicator } from "@/shared/ui/SlidingIndicator";
import { useDestinations, type DestinationStatus } from "../api/visa";
import { formatDatasetDate, visaDataset } from "../model/dataset";
import { searchHref, type ExploreFilter, type ExploreView, type VisaSearch } from "../model/search";
import {
  POPULAR_DESTINATIONS,
  STATUS,
  statusPill,
  TONE_COLORS,
  type StatusTone,
} from "../model/status";
import { ArrowRightIcon, ChevronRightIcon, InfoIcon, ToneIcon } from "./icons";
import { useVisaSearchForm, VisaSearchForm } from "./VisaSearchForm";
import styles from "./visaHome.module.css";

interface VisaCheckHomeProps {
  /** Passport to start with (from the URL, the travel profile or the last visit). */
  passport: string | null;
  onSubmit: (values: VisaSearch) => void;
  onPassportChange?: (code: string | null) => void;
  /** The list's visa-type chip and "Official only" switch; kept in the URL by the page. */
  view: ExploreView;
  onViewChange: (view: ExploreView) => void;
}

type Filter = ExploreFilter;
/** `label` is the short chip text; `name` is used in sentences and for screen readers. */
const FILTERS: { id: Filter; label: string; name: string }[] = [
  { id: "all", label: "All", name: "All destinations" },
  { id: "success", label: "Visa-free", name: "Visa-free" },
  { id: "info", label: "On arrival", name: "Visa on arrival" },
  { id: "violet", label: "e-Visa", name: "e-Visa" },
  { id: "danger", label: "Visa required", name: "Visa required" },
];

/** How many rows the list shows before "Show all". */
const LIST_PAGE = 16;

const toneOf = (d: DestinationStatus | undefined): StatusTone =>
  d?.status ? STATUS[d.status].tone : "neutral";

/**
 * Visa check home: one search row (passport → destination → optional dates), then every
 * destination for that passport in one filterable list; the visa types are explained in a dialog.
 */
export function VisaCheckHome({
  passport,
  onSubmit,
  onPassportChange,
  view,
  onViewChange,
}: VisaCheckHomeProps) {
  const form = useVisaSearchForm({ passport });
  const { setValue, handleSubmit, setFocus, control } = form;
  const currentPassport = useWatch({ control, name: "passport" }) || null;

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
        view={view}
        onView={(v) => smoothly(() => onViewChange(v))}
        onPick={pick}
        onChoosePassport={() => setFocus("passport")}
      />
    </>
  );
}

/** Popular destinations first (the picker's ten, then a few more), then A–Z. */
const EXPLORE_ORDER = [...POPULAR_DESTINATIONS, "CN", "KR", "GB", "EG", "MV", "SG"];
const POPULAR_RANK = new Map(EXPLORE_ORDER.map((c, i) => [c, i]));

interface Row {
  code: string;
  name: string;
  status: DestinationStatus | undefined;
}

function sortRows(rows: Row[]): Row[] {
  const rank = (r: Row) => POPULAR_RANK.get(r.code) ?? Infinity;
  return [...rows].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

/**
 * Every destination in one list, for the chosen passport: filter by visa type (chips with
 * counts) and keep only officially confirmed rules.
 */
function Explore({
  passport,
  view,
  onView,
  onPick,
  onChoosePassport,
}: {
  passport: string | null;
  view: ExploreView;
  onView: (view: ExploreView) => void;
  onPick: (code: string) => void;
  onChoosePassport: () => void;
}) {
  const countries = useCountries();
  const statuses = useDestinations(passport);
  const { filter, officialOnly } = view;
  const onFilter = (f: Filter) => onView({ ...view, filter: f });
  const [expanded, setExpanded] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const panelVt = useViewTransitionName("panel");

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
  const found = sortRows(base.filter((r) => active === "all" || toneOf(r.status) === active));
  const shown = expanded ? found : found.slice(0, LIST_PAGE);
  const loading = countries.isPending || (!!passport && statuses.isPending);
  const error = countries.error?.message ?? (statuses.isError ? statuses.error.message : null);
  const filterLabel = FILTERS.find((f) => f.id === active)!.name;
  const passportName = countries.data?.find((c) => c.code === passport)?.name;
  const countLabel = (n: number) => `${n} ${n === 1 ? "country" : "countries"}`;
  const updated = formatDatasetDate(visaDataset.generated);
  const showCounts = !!passport && !loading;

  return (
    <section className={styles.main} aria-labelledby="vc-explore">
      <div className={styles.exploreHead}>
        <div className={styles.exploreTitle}>
          <h2 id="vc-explore" className={styles.h2}>
            Explore destinations
          </h2>
          <p className={styles.exploreSub} aria-live="polite">
            {loading
              ? "Loading destinations…"
              : passport
                ? `${countLabel(found.length)} for your passport from ${passportName ?? passport}${
                    officialOnly ? " with an official source" : ""
                  } · updated ${updated}`
                : `Choose your passport to see what you need for each country · updated ${updated}`}
          </p>
        </div>
        <button type="button" className={styles.linkButton} onClick={() => setLegendOpen(true)}>
          <InfoIcon size={14} /> What do these mean?
        </button>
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
              aria-label={showCounts ? `${f.name}, ${countLabel(counts[f.id])}` : f.name}
              title={!passport && f.id !== "all" ? "Choose your passport first" : undefined}
              onClick={() => onFilter(f.id)}
            >
              {f.id !== "all" ? (
                <span className={styles.chipIcon} style={{ color: TONE_COLORS[f.id].fg }}>
                  <ToneIcon tone={f.id} size={14} />
                </span>
              ) : null}
              <span className={styles.chipLabel}>{f.label}</span>
              {/* the slot stays while counts load, so the chips never change width */}
              {passport ? (
                <span className={styles.chipCount}>{showCounts ? counts[f.id] : ""}</span>
              ) : null}
            </button>
          ))}
        </div>
        {passport ? (
          <button
            type="button"
            role="switch"
            aria-checked={officialOnly}
            className={styles.switch}
            title="Show only rules checked against an official government source"
            onClick={() => onView({ ...view, officialOnly: !officialOnly })}
          >
            <span className={styles.switchTrack} aria-hidden="true">
              <span className={styles.switchKnob} />
            </span>
            Official only
          </button>
        ) : null}
      </div>

      {!passport ? (
        <div className={styles.passportPrompt}>
          <span>
            <strong>Choose your passport</strong> to see the visa status of every country and filter
            by visa type.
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
        className={`${styles.results} ${panelVt.className}`}
        style={panelVt.style}
      >
        {error ? (
          <p role="alert" className={styles.empty}>
            {error}
          </p>
        ) : loading ? (
          <ul className={styles.list} aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => (
              <li key={i} className={styles.rowSkeleton} />
            ))}
          </ul>
        ) : found.length === 0 ? (
          <div className={styles.emptyBox}>
            <p className={styles.empty}>
              No countries here
              {active !== "all" ? ` in ${filterLabel}` : ""}
              {officialOnly ? " with an official source" : ""}.
            </p>
            <button
              type="button"
              className={styles.clear}
              onClick={() => onView({ filter: "all", officialOnly: false })}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <ul className={styles.list}>
              {shown.map((r) => (
                <li key={r.code}>
                  <Destination row={r} passport={passport} onPick={onPick} />
                </li>
              ))}
            </ul>
            {shown.length < found.length ? (
              <button type="button" className={styles.more} onClick={() => setExpanded(true)}>
                Show all {found.length}
              </button>
            ) : null}
          </>
        )}
      </div>
      <LegendDialog open={legendOpen} onClose={() => setLegendOpen(false)} />
    </section>
  );
}

function Destination({
  row,
  passport,
  onPick,
}: {
  row: Row;
  passport: string | null;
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

  const content = (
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
  // with a passport it opens the result; without, picking it asks for the passport
  return passport ? (
    <Link href={searchHref({ passport, destination: row.code })} className={styles.row}>
      {content}
    </Link>
  ) : (
    <button type="button" className={styles.row} onClick={() => onPick(row.code)}>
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

/** "What do these mean?": the visa types explained, in a dialog. */
function LegendDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="What the visa types mean"
      subtitle="The label next to each country, for your passport."
      icon={<InfoIcon size={18} />}
      width={480}
    >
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
      <p className={styles.legendFoot}>
        &ldquo;Unconfirmed&rdquo; means the rule hasn&apos;t been checked against an official source
        yet: confirm with the embassy. Final entry decisions are made by border officials.
      </p>
    </Dialog>
  );
}
