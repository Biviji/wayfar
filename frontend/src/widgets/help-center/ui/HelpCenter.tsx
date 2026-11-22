"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useMemo, useState, type ComponentType } from "react";
import { routes } from "@/shared/config/routes";
import {
  ArrowRightIcon,
  CalendarIcon,
  ChevronRightIcon,
  CloseIcon,
  Container,
  DocIcon,
  LockIcon,
  SearchIcon,
  ShieldCheckIcon,
  SparkleIcon,
  UsersIcon,
} from "@/shared/ui";
import {
  HELP_ARTICLES,
  HELP_TOPICS,
  POPULAR_SEARCHES,
  SUPPORT_EMAIL,
  type HelpArticle,
  type HelpTopicId,
} from "../model/articles";
import { parseTopic, searchArticles } from "../model/search";
import styles from "./helpCenter.module.css";

const TOPIC_ICONS: Record<HelpTopicId, ComponentType<{ size?: number }>> = {
  start: SparkleIcon,
  visas: ShieldCheckIcon,
  trips: CalendarIcon,
  documents: DocIcon,
  social: UsersIcon,
  account: LockIcon,
};

const TOPIC_IDS = HELP_TOPICS.map((t) => t.id);
const countIn = (topic: HelpTopicId) => HELP_ARTICLES.filter((a) => a.topic === topic).length;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Help centre: search, topics and answers. `?q=` and `?topic=` keep the view in the URL. */
export function HelpCenter() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState(() => params.get("q") ?? "");
  const topic = parseTopic(params.get("topic"), TOPIC_IDS);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const searchId = useId();

  const results = useMemo(() => searchArticles(HELP_ARTICLES, query, topic), [query, topic]);
  const filtering = query.trim() !== "" || topic !== null;

  function setUrl(next: { q?: string; topic?: HelpTopicId | null }) {
    const q = new URLSearchParams(params.toString());
    const set = (k: string, v: string | null | undefined) => (v ? q.set(k, v) : q.delete(k));
    if ("q" in next) set("q", next.q?.trim());
    if ("topic" in next) set("topic", next.topic);
    const s = q.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  }

  function search(value: string) {
    setQuery(value);
    setUrl({ q: value });
  }

  // /help#visa-accuracy opens that answer and scrolls to it
  useEffect(() => {
    function openFromHash() {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!HELP_ARTICLES.some((a) => a.id === id)) return;
      setOpen((prev) => new Set(prev).add(id));
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
    }
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, []);

  const toggle = (id: string, isOpen: boolean) =>
    setOpen((prev) => {
      if (prev.has(id) === isOpen) return prev;
      const next = new Set(prev);
      if (isOpen) next.add(id);
      else next.delete(id);
      return next;
    });

  // a single match is opened straight away
  const onlyMatch = filtering && results.length === 1 ? results[0].id : null;
  const isOpen = (id: string) => open.has(id) || id === onlyMatch;

  const topicTitle = HELP_TOPICS.find((t) => t.id === topic)?.title;
  const heading = query.trim()
    ? `Results for “${query.trim()}”${topicTitle ? ` in ${topicTitle}` : ""}`
    : (topicTitle ?? "Frequently asked questions");

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <Container className={styles.heroInner}>
          <h1 className={styles.title}>How can we help?</h1>
          <form role="search" className={styles.searchForm} onSubmit={(e) => e.preventDefault()}>
            <label htmlFor={searchId} className="sr-only">
              Search help articles
            </label>
            <SearchIcon size={17} className={styles.searchIcon} />
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder="Search help articles"
              autoComplete="off"
              className={styles.searchInput}
            />
            {query ? (
              <button
                type="button"
                className={styles.clear}
                onClick={() => search("")}
                aria-label="Clear search"
              >
                <CloseIcon size={15} />
              </button>
            ) : null}
          </form>
          <div className={styles.popular}>
            <span>Popular:</span>
            {POPULAR_SEARCHES.map((p) => (
              <button key={p} type="button" className={styles.chip} onClick={() => search(p)}>
                {p}
              </button>
            ))}
          </div>
        </Container>
      </section>

      <Container className={styles.body}>
        <section aria-labelledby="help-topics" className={styles.section}>
          <h2 id="help-topics" className={styles.h2}>
            Browse topics
          </h2>
          <div className={styles.topics}>
            {HELP_TOPICS.map((t) => {
              const Icon = TOPIC_ICONS[t.id];
              const on = topic === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={on}
                  className={styles.topic}
                  onClick={() => setUrl({ topic: on ? null : t.id })}
                >
                  <span className={styles.topicIcon}>
                    <Icon size={17} />
                  </span>
                  <span className={styles.topicText}>
                    <span className={styles.topicTitle}>{t.title}</span>
                    <span className={styles.topicBlurb}>{t.blurb}</span>
                    <span className={styles.topicCount}>{plural(countIn(t.id), "article")}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <div className={styles.columns}>
          <section aria-labelledby="help-results" className={styles.results}>
            <div className={styles.resultsHead}>
              <h2 id="help-results" className={styles.h2}>
                {heading}
              </h2>
              {filtering ? (
                <button
                  type="button"
                  className={styles.reset}
                  onClick={() => {
                    setQuery("");
                    setUrl({ q: "", topic: null });
                  }}
                >
                  Show all
                </button>
              ) : null}
            </div>
            <p className="sr-only" aria-live="polite">
              {filtering ? plural(results.length, "article") + " found" : ""}
            </p>

            {results.length === 0 ? (
              <div className={styles.empty}>
                <p className={styles.emptyTitle}>No answers match that yet</p>
                <p className={styles.emptyText}>
                  Try fewer or different words, or browse a topic. You can always ask us at{" "}
                  <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
                </p>
              </div>
            ) : filtering ? (
              <Answers articles={results} isOpen={isOpen} onToggle={toggle} />
            ) : (
              HELP_TOPICS.map((t) => (
                <div key={t.id} className={styles.group}>
                  <h3 className={styles.h3}>{t.title}</h3>
                  <Answers
                    articles={results.filter((a) => a.topic === t.id)}
                    isOpen={isOpen}
                    onToggle={toggle}
                  />
                </div>
              ))
            )}
          </section>

          <aside className={styles.aside} aria-labelledby="help-contact">
            <div className={styles.card}>
              <h2 id="help-contact" className={styles.cardTitle}>
                Still need help?
              </h2>
              <p className={styles.cardText}>
                Write to us and we&apos;ll reply within one working day. If a visa result looks
                wrong, include your passport, the destination and a link to the official source.
              </p>
              <a href={`mailto:${SUPPORT_EMAIL}`} className={styles.contact}>
                Contact support
              </a>
              <span className={styles.email}>{SUPPORT_EMAIL}</span>
            </div>
            <nav aria-label="Useful links" className={styles.card}>
              <span className={styles.cardLabel}>Useful links</span>
              {[
                { href: routes.visaCheck, label: "Check visa rules" },
                { href: routes.privacy, label: "Privacy policy" },
                { href: routes.terms, label: "Terms of use" },
                { href: routes.cookies, label: "Cookie policy" },
              ].map((l) => (
                <Link key={l.href} href={l.href} className={styles.usefulLink}>
                  {l.label}
                  <ChevronRightIcon size={14} />
                </Link>
              ))}
            </nav>
          </aside>
        </div>
      </Container>
    </div>
  );
}

function Answers({
  articles,
  isOpen,
  onToggle,
}: {
  articles: HelpArticle[];
  isOpen: (id: string) => boolean;
  onToggle: (id: string, open: boolean) => void;
}) {
  return (
    <div className={styles.list}>
      {articles.map((a) => (
        <details
          key={a.id}
          id={a.id}
          className={styles.item}
          open={isOpen(a.id)}
          onToggle={(e) => onToggle(a.id, e.currentTarget.open)}
        >
          <summary className={styles.question}>
            {a.question}
            <ChevronRightIcon size={15} className={styles.chevron} />
          </summary>
          <div className={styles.answer}>
            {a.body.map((p) => (
              <p key={p}>{p}</p>
            ))}
            {a.links?.length ? (
              <div className={styles.links}>
                {a.links.map((l) => (
                  <Link key={l.href} href={l.href} className={styles.answerLink}>
                    {l.label} <ArrowRightIcon size={13} />
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        </details>
      ))}
    </div>
  );
}
