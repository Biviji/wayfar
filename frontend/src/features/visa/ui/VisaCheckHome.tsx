"use client";

import { useWatch } from "react-hook-form";
import { useCountries } from "@/shared/api/countries";
import { CountryFlag } from "@/shared/ui/CountryFlag";
import { useDestinations } from "../api/visa";
import { formatDatasetDate, visaDataset } from "../model/dataset";
import type { VisaSearch } from "../model/search";
import { POPULAR_DESTINATIONS, STATUS, statusPill, TONE_COLORS } from "../model/status";
import { ChevronRightIcon, ToneIcon } from "./icons";
import { useVisaSearchForm, VisaSearchForm } from "./VisaSearchForm";
import styles from "./visa.module.css";

interface VisaCheckHomeProps {
  /** Passport to start with (from the URL, the travel profile or the last visit). */
  passport: string | null;
  onSubmit: (values: VisaSearch) => void;
  onPassportChange?: (code: string | null) => void;
}

/** Board VisaCheck: heading, search bar, popular destinations and the legend. */
export function VisaCheckHome({ passport, onSubmit, onPassportChange }: VisaCheckHomeProps) {
  const form = useVisaSearchForm({ passport });
  const { setValue, handleSubmit, setFocus, control } = form;
  const currentPassport = useWatch({ control, name: "passport" });

  function pick(code: string) {
    setValue("destination", code, { shouldValidate: true });
    // with a passport this goes straight to the result; without, it asks for the passport
    void handleSubmit(onSubmit, (errors) => {
      if (errors.passport) setFocus("passport");
    })();
  }

  return (
    <>
      <div className={styles.head}>
        <h1 className={styles.h1}>Visa check</h1>
        <p className={styles.lead}>See what you need to enter any country with your passport.</p>
      </div>

      <VisaSearchForm form={form} onSubmit={onSubmit} onPassportChange={onPassportChange} />

      <div className={styles.columns}>
        <PopularDestinations passport={currentPassport || null} onPick={pick} />
        <ResultsLegend />
      </div>
    </>
  );
}

function PopularDestinations({
  passport,
  onPick,
}: {
  passport: string | null;
  onPick: (code: string) => void;
}) {
  const countries = useCountries();
  const statuses = useDestinations(passport);
  const names = new Map(countries.data?.map((c) => [c.code, c.name]));
  const byCode = new Map(statuses.data?.map((d) => [d.code, d]));

  return (
    <section className={styles.popular} aria-labelledby="vc-popular">
      <div className={styles.sectionHead}>
        <h2 id="vc-popular" className={styles.h2}>
          Popular destinations
        </h2>
        <span className={styles.small}>Data as of {formatDatasetDate(visaDataset.generated)}</span>
      </div>
      <div className={styles.grid}>
        {POPULAR_DESTINATIONS.map((code) => {
          const name = names.get(code) ?? code;
          const d = byCode.get(code);
          const pill = passport
            ? statuses.isPending
              ? { text: "Checking…", tone: "neutral" as const }
              : statusPill(d?.status, d?.max_stay_days)
            : { text: "Choose your passport", tone: "neutral" as const };
          const tone = TONE_COLORS[pill.tone];
          return (
            <button key={code} type="button" className={styles.card} onClick={() => onPick(code)}>
              <span className={styles.cardTop}>
                <CountryFlag code={code} width={32} />
                <span style={{ color: "var(--text-faint)", display: "flex" }}>
                  <ChevronRightIcon />
                </span>
              </span>
              <span className={styles.cardBody}>
                <span className={styles.cardName}>{name}</span>
                <span className={styles.pill} style={{ background: tone.bg, color: tone.fg }}>
                  {pill.text}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

const LEGEND = [
  { status: "visa_free", tone: "success" },
  { status: "visa_on_arrival", tone: "info" },
  { status: "evisa", tone: "violet" },
  { status: "visa_required", tone: "danger" },
] as const;

function ResultsLegend() {
  const row = (key: string, tone: keyof typeof TONE_COLORS, title: string, text: string) => (
    <div key={key} className={styles.legendRow}>
      <span
        className={styles.legendIcon}
        style={{ background: TONE_COLORS[tone].bg, color: TONE_COLORS[tone].fg }}
      >
        <ToneIcon tone={tone} />
      </span>
      <span className={styles.legendText}>
        <span className={styles.legendTitle}>{title}</span>
        <span className={styles.muted}>{text}</span>
      </span>
    </div>
  );
  return (
    <aside className={`wf-aside ${styles.legend}`} aria-labelledby="vc-legend">
      <h2 id="vc-legend" className={styles.h2}>
        What the results mean
      </h2>
      {LEGEND.map(({ status, tone }) =>
        row(status, tone, STATUS[status].label, STATUS[status].meaning),
      )}
      {row(
        "none",
        "neutral",
        "No data",
        "We don't have reliable data yet. Check official sources.",
      )}
    </aside>
  );
}
