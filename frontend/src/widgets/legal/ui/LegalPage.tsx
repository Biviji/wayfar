import Link from "next/link";
import type { ReactNode } from "react";
import type { LegalDoc } from "../model/types";
import { Contents } from "./Contents";
import styles from "./legal.module.css";

const RELATED = [
  { href: "/privacy", label: "Privacy policy" },
  { href: "/terms", label: "Terms of use" },
  { href: "/cookies", label: "Cookie policy" },
] as const;

/** A legal document: its contents (with the section being read marked) and the text. */
export function LegalPage({ doc, path }: { doc: LegalDoc; path: string }) {
  return (
    <div className={styles.layout}>
      <nav aria-label="On this page" className={styles.toc}>
        <span className={styles.tocLabel}>On this page</span>
        <Contents sections={doc.sections.map(({ id, title }) => ({ id, title }))} />
        <div className={styles.related}>
          <strong>Related</strong>
          {RELATED.map((r) => (
            <Link
              key={r.href}
              href={r.href}
              aria-current={r.href === path ? "page" : undefined}
              prefetch={false}
            >
              {r.label}
            </Link>
          ))}
          {/* opens the cookie choices (widgets/prototype PrototypeRuntime, on every page) */}
          <a href="#cookie-preferences">Cookie settings</a>
        </div>
      </nav>
      <article className={styles.article}>
        <div className={styles.head}>
          <h1>{doc.title}</h1>
          <span className={styles.updated}>Last updated {doc.updated}</span>
        </div>
        {doc.notice ? (
          <div className={styles.notice} role="note">
            {doc.notice}
          </div>
        ) : null}
        <div className={styles.short}>
          <strong>The short version</strong>
          <ul>
            {doc.short.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>
        {doc.sections.map((s) => (
          <section key={s.id} id={s.id} className={styles.section} aria-labelledby={`${s.id}-h`}>
            <h2 id={`${s.id}-h`}>{s.title}</h2>
            {s.body}
          </section>
        ))}
      </article>
    </div>
  );
}

/** A table in a legal text: header cells, then rows. */
export function LegalTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className={styles.tableWrap}>
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
