"use client";

import type { ReactNode } from "react";

import Link from "next/link";
import { useCountries } from "@/shared/api/countries";
import { toast } from "@/shared/lib/toast";
import { CountryFlag } from "@/shared/ui/CountryFlag";
import { ApiError } from "@/shared/api/client";
import {
  AlertIcon as StateAlertIcon,
  RefreshIcon as StateRefreshIcon,
  StatusScreen,
  WifiOffIcon,
} from "@/shared/ui/states";
import { useVisaCheck, type VisaCheck } from "../api/visa";
import { tripLine, resultChips, resultHeadline, resultSummary, toneOf } from "../model/result";
import { searchHref, type VisaSearch } from "../model/search";
import { formatDate, formatStay, STATUS, statusPill, TONE_COLORS } from "../model/status";
import {
  AlertIcon,
  ArrowLeftIcon,
  CalendarIcon,
  CheckIcon,
  DocIcon,
  ExternalIcon,
  InfoIcon,
  LinkIcon,
  PlusIcon,
  QuestionIcon,
  RefreshIcon,
  SendIcon,
  ToneIcon,
} from "./icons";
import { useVisaSearchForm, VisaSearchForm } from "./VisaSearchForm";
import styles from "./visa.module.css";

const BORDER_NOTE = "Final entry decisions are made by border officials.";

interface VisaResultViewProps {
  search: VisaSearch;
  onSubmit: (values: VisaSearch) => void;
  onPassportChange?: (code: string | null) => void;
  /** Where "Plan a trip here" goes. */
  planHref: (destination: string) => string;
  /** Extra button under "Plan a trip here", e.g. Save (from the saved feature). */
  extraAction?: ReactNode;
  /** Where "← Visa check" goes: the destination list as it was left; that passport's list by default. */
  backHref?: string;
}

/** Boards VisaFree / VisaArrival / VisaEvisa / VisaRequired / VisaNoData. */
export function VisaResultView({
  search,
  onSubmit,
  onPassportChange,
  backHref,
  planHref,
  extraAction,
}: VisaResultViewProps) {
  const check = useVisaCheck(search);
  const countries = useCountries();
  const name = (code: string) => countries.data?.find((c) => c.code === code)?.name ?? code;
  // the form starts from the URL; a new search changes the URL and remounts this view
  const form = useVisaSearchForm(search);

  const data = check.data;
  const asOf = data?.rule ? ` · visa data as of ${formatDate(data.rule.last_checked)}` : "";

  return (
    <>
      <div className={styles.head}>
        <Link href={backHref ?? searchHref({ passport: search.passport })} className={styles.back}>
          <ArrowLeftIcon />
          <span>Visa check</span>
        </Link>
        <div className={styles.titleRow}>
          <CountryFlag code={search.destination} width={40} />
          <div className={styles.titleText}>
            <h1 className={styles.h1}>{name(search.destination)}</h1>
            <span className={styles.lead}>
              For your passport from {name(search.passport)}
              {asOf}
            </span>
          </div>
        </div>
      </div>

      <VisaSearchForm
        form={form}
        onSubmit={onSubmit}
        onPassportChange={onPassportChange}
        variant="compact"
      />

      {check.isPending ? (
        <div className={styles.skeleton} role="status" aria-label="Checking the entry rules…" />
      ) : check.isError ? (
        <StatusScreen
          framed
          headingLevel={2}
          tone="danger"
          icon={
            check.error instanceof ApiError && check.error.status === 0 ? (
              <WifiOffIcon size={26} />
            ) : (
              <StateAlertIcon size={26} />
            )
          }
          title={
            check.error instanceof ApiError && check.error.status === 0
              ? "Can't reach Wayfar"
              : "We couldn't check the rules"
          }
          actions={[
            {
              label: "Try again",
              onClick: () => void check.refetch(),
              primary: true,
              icon: <StateRefreshIcon />,
            },
          ]}
        >
          {check.error.message}
        </StatusScreen>
      ) : data?.rule ? (
        <Result
          data={data}
          rule={data.rule}
          planHref={planHref(search.destination)}
          extraAction={extraAction}
        />
      ) : data ? (
        <NoData data={data} />
      ) : null}
    </>
  );
}

type Rule = NonNullable<VisaCheck["rule"]>;

function Result({
  data,
  rule,
  planHref,
  extraAction,
}: {
  data: VisaCheck;
  rule: Rule;
  planHref: string;
  extraAction?: ReactNode;
}) {
  const tone = TONE_COLORS[toneOf(rule)];
  const unconfirmed = !rule.verified;
  const trip = tripLine(rule, data.trip);
  const chips = resultChips(rule);
  const passport = data.passport.name;
  const destination = data.destination.name;
  const pill = statusPill(rule.status, rule.max_stay_days);

  const goodToKnow = [
    ...(rule.stay_rule && !chips.includes(rule.stay_rule) ? [rule.stay_rule] : []),
    ...(rule.notes ? [rule.notes] : []),
    ...rule.exceptions,
    ...(data.policy_summary ? [data.policy_summary] : []),
  ];

  return (
    <div className={styles.layout}>
      <div className={styles.mainCol}>
        <section
          className={styles.result}
          data-unconfirmed={unconfirmed || undefined}
          style={unconfirmed ? undefined : { background: tone.bg }}
          aria-labelledby="vc-headline"
        >
          <div className={styles.resultTop}>
            <div className={styles.resultIcon} style={unconfirmed ? undefined : { color: tone.fg }}>
              {unconfirmed ? (
                <QuestionIcon size={20} />
              ) : (
                <ToneIcon tone={toneOf(rule)} size={20} />
              )}
            </div>
            <div className={styles.resultText}>
              <span
                className={styles.eyebrow}
                style={{ color: unconfirmed ? "var(--text)" : tone.fg }}
              >
                {unconfirmed
                  ? `Not confirmed · ${STATUS[rule.status].label}`
                  : STATUS[rule.status].eyebrow}
              </span>
              <h2 id="vc-headline" className={styles.headline}>
                {unconfirmed ? `Likely: ${pill.text}` : resultHeadline(rule)}
              </h2>
              <p className={styles.summary}>
                {unconfirmed
                  ? `Our data says: ${resultSummary(rule, passport, destination)}`
                  : resultSummary(rule, passport, destination)}
              </p>
            </div>
          </div>

          {unconfirmed ? (
            <div className={styles.unconfirmed} role="note">
              <AlertIcon size={16} />
              <span>
                <strong>Confirm with the embassy.</strong> This comes from {rule.source.name} (
                {formatDate(rule.last_checked)}), not from an official source of {destination}. We
                haven&apos;t checked it yet, so don&apos;t book on it alone.
              </span>
            </div>
          ) : null}

          {chips.length ? (
            <div className={styles.chips}>
              {chips.map((c) => (
                <span key={c} className={styles.chip}>
                  <CalendarIcon />
                  {c}
                </span>
              ))}
            </div>
          ) : null}

          {trip ? (
            <div className={styles.tripLine}>
              <span
                className={styles.tripIcon}
                style={
                  trip.tone === "ok"
                    ? { background: "var(--status-free-bg)", color: "var(--status-free-text)" }
                    : trip.tone === "bad"
                      ? {
                          background: "var(--status-denied-bg)",
                          color: "var(--status-denied-text)",
                        }
                      : { background: "var(--divider)", color: "var(--text)" }
                }
              >
                {trip.tone === "ok" ? (
                  <CheckIcon />
                ) : trip.tone === "bad" ? (
                  <AlertIcon />
                ) : (
                  <InfoIcon />
                )}
              </span>
              <span>
                <strong>{trip.lead}</strong>
                {trip.text}
                {unconfirmed && trip.tone === "ok" ? " If our data is right." : ""}
              </span>
            </div>
          ) : null}
        </section>

        <TripLengthCard data={data} rule={rule} />

        <NeedsSection rule={rule} />

        {goodToKnow.length ? (
          <section className={styles.panel} aria-labelledby="vc-know">
            <h2 id="vc-know" className={styles.h2}>
              Good to know
            </h2>
            {goodToKnow.map((t) => (
              <p key={t} className={styles.note} style={{ margin: 0 }}>
                <InfoIcon />
                <span>{t}</span>
              </p>
            ))}
          </section>
        ) : null}
      </div>

      <aside className={styles.sidebar} aria-label="Summary">
        <AtAGlance rule={rule} planHref={planHref} extraAction={extraAction} />
        <SourcePanel rule={rule} />
      </aside>
    </div>
  );
}

/**
 * Everything to sort out for the trip: the visa or permit (where to apply, the documents and
 * the steps), the forms to fill in before arriving, and what the border may ask for.
 */
function NeedsSection({ rule }: { rule: Rule }) {
  const a = rule.authorization;
  const forms = rule.forms ?? [];
  if (!a && !forms.length && !rule.conditions.length) return null;
  const meta = a
    ? [a.fee && `Fee: ${a.fee}`, a.processing && `Processing: ${a.processing}`].filter(Boolean)
    : [];
  return (
    <section className={styles.needs} aria-labelledby="vc-needs">
      <h2 id="vc-needs" className={styles.needsTitle}>
        What you&apos;ll need
      </h2>
      {a ? (
        <div className={styles.needRow}>
          <span className={styles.needIcon}>
            <DocIcon />
          </span>
          <div className={styles.needText}>
            <span className={styles.needTitle}>{a.name}</span>
            {meta.length ? <span className={styles.muted}>{meta.join(" · ")}</span> : null}
            {a.where ? (
              <span className={styles.muted}>
                <strong className={styles.label}>Where to apply:</strong> {a.where}
              </span>
            ) : null}
            {a.url ? (
              <a href={a.url} target="_blank" rel="noreferrer" className={styles.sourceLink}>
                <ExternalIcon />
                <span>Apply on the official site</span>
              </a>
            ) : null}
            {a.documents?.length ? (
              <div className={styles.needGroup}>
                <h3 className={styles.needGroupTitle}>Documents</h3>
                <ul className={styles.docList}>
                  {a.documents.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {a.steps?.length ? (
              <div className={styles.needGroup}>
                <h3 className={styles.needGroupTitle}>How to apply</h3>
                <ol className={styles.stepList}>
                  {a.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
      {forms.map((f) => (
        <div key={f.name} className={styles.needRow}>
          <span className={styles.needIcon}>
            <DocIcon />
          </span>
          <div className={styles.needText}>
            <span className={styles.needTitle}>{f.name}</span>
            <span className={styles.muted}>
              {[f.when, f.fee ? `Fee: ${f.fee}` : "Free"].filter(Boolean).join(" · ")}
            </span>
            {f.url ? (
              <a href={f.url} target="_blank" rel="noreferrer" className={styles.sourceLink}>
                <ExternalIcon />
                <span>Fill in on the official site</span>
              </a>
            ) : null}
          </div>
        </div>
      ))}
      {rule.conditions.map((c) => (
        <div key={c} className={styles.needRow}>
          <span className={styles.needIcon}>
            <CheckIcon />
          </span>
          <div className={styles.needText}>
            <span className={styles.needTitle}>{c}</span>
          </div>
        </div>
      ))}
    </section>
  );
}

const QUICK_STAYS = [7, 14, 30, 60, 90];

/** Without a length of stay: one-tap lengths to see if the trip fits the limit. */
function TripLengthCard({ data, rule }: { data: VisaCheck; rule: Rule }) {
  if (data.trip.days || !rule.max_stay_days) return null;
  return (
    <section className={styles.panel} aria-labelledby="vc-length">
      <h2 id="vc-length" className={styles.h2}>
        Will your trip fit?
      </h2>
      <p className={styles.muted} style={{ margin: 0 }}>
        Pick how long you&apos;ll stay to compare it with the {formatStay(rule.max_stay_days)}{" "}
        limit, or pick your travel dates above.
      </p>
      <div className={styles.stayChips}>
        {QUICK_STAYS.map((days) => (
          <Link
            key={days}
            href={searchHref({
              passport: data.passport.code,
              destination: data.destination.code,
              days,
            })}
            className={styles.stayChip}
            scroll={false}
          >
            {days} days
          </Link>
        ))}
      </div>
    </section>
  );
}

function maxStayText(rule: Rule) {
  if (rule.status === "own_country" || rule.status === "free_movement") return "No limit";
  if (rule.status === "visa_required") return "Set by your visa";
  if (rule.status === "no_admission") return "Entry not allowed";
  return rule.max_stay_days ? formatStay(rule.max_stay_days) : "Not known";
}

/** Sidebar summary: the short answer and the actions, at a normal size. */
function AtAGlance({
  rule,
  planHref,
  extraAction,
}: {
  rule: Rule;
  planHref: string;
  extraAction?: ReactNode;
}) {
  const pill = statusPill(rule.status, null);
  const tone = TONE_COLORS[pill.tone];

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast("Link copied");
    } catch {
      toast("Couldn't copy the link. Copy it from the address bar.");
    }
  }

  return (
    <section className={styles.panel} aria-labelledby="vc-glance">
      <h2 id="vc-glance" className={styles.h2}>
        At a glance
      </h2>
      <dl className={styles.glance}>
        <div>
          <dt>Status</dt>
          <dd>
            <span className={styles.pillSmall} style={{ background: tone.bg, color: tone.fg }}>
              {rule.verified ? pill.text : `${pill.text} (unconfirmed)`}
            </span>
          </dd>
        </div>
        <div>
          <dt>Maximum stay</dt>
          <dd>{maxStayText(rule)}</dd>
        </div>
        <div>
          <dt>Checked</dt>
          <dd>{formatDate(rule.last_checked)}</dd>
        </div>
        <div>
          <dt>Source</dt>
          <dd>{rule.verified ? "Official" : "Not confirmed"}</dd>
        </div>
      </dl>
      <div className={styles.sideActions}>
        <Link href={planHref} className={styles.plan}>
          <PlusIcon />
          Plan a trip here
        </Link>
        {extraAction}
        <button type="button" className={styles.copy} onClick={() => void copyLink()}>
          <LinkIcon />
          Copy link
        </button>
      </div>
    </section>
  );
}

function SourcePanel({ rule }: { rule: Rule }) {
  return (
    <section className={styles.panel} aria-labelledby="vc-sources">
      <h2 id="vc-sources" className={styles.h2}>
        {rule.verified ? "Official sources" : "Where this comes from"}
      </h2>
      {rule.verified ? (
        <span
          className={styles.badge}
          style={{ background: "var(--status-free-bg)", color: "var(--status-free-text)" }}
        >
          <CheckIcon size={12} />
          Official source · Checked {formatDate(rule.last_checked)}
        </span>
      ) : (
        <span
          className={styles.badge}
          style={{ background: "var(--status-required-bg)", color: "var(--status-required-text)" }}
        >
          <AlertIcon size={12} />
          Unconfirmed · Confirm with the embassy
        </span>
      )}
      <a href={rule.source.url} target="_blank" rel="noreferrer" className={styles.sourceLink}>
        <ExternalIcon />
        <span>{rule.source.name}</span>
      </a>
      <span className={styles.muted}>
        Rules can change. Always confirm with the embassy or official site before you book.{" "}
        {BORDER_NOTE}
      </span>
    </section>
  );
}

function NoData({ data }: { data: VisaCheck }) {
  return (
    <>
      <section className={styles.empty} aria-labelledby="vc-empty">
        <span className={styles.emptyIcon}>
          <QuestionIcon size={24} />
        </span>
        <h2 id="vc-empty" className={styles.emptyTitle}>
          We don&apos;t have visa data for this destination
        </h2>
        <p className={styles.emptyText}>
          We have no rule yet for a passport from {data.passport.name} going to{" "}
          {data.destination.name}. Confirm with the embassy of {data.destination.name} before you
          book. {BORDER_NOTE}
        </p>
        <div className={styles.actions}>
          <Link href="/help" className={styles.secondaryLink}>
            <SendIcon />
            Tell us what&apos;s missing
          </Link>
        </div>
      </section>
      <section className={styles.panel} aria-labelledby="vc-why">
        <h2 id="vc-why" className={styles.h2}>
          Why this can happen
        </h2>
        <p className={styles.note} style={{ margin: 0 }}>
          <InfoIcon />
          <span>
            The place isn&apos;t a country, or it is a territory with its own entry rules.
          </span>
        </p>
        <p className={styles.note} style={{ margin: 0 }}>
          <RefreshIcon />
          <span>The rules changed recently and we are still checking them.</span>
        </p>
      </section>
    </>
  );
}
