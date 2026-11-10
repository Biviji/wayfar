"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api/client";

interface Mail {
  id: string;
  to: string;
  subject: string;
  body: string;
  created_at: string;
}

/** Turns URLs in a mail body into links. */
function Body({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/\S+)/g);
  return (
    <p className="m-0 text-[13px] leading-relaxed whitespace-pre-wrap text-text">
      {parts.map((part, i) =>
        /^https?:\/\//.test(part) ? (
          <a
            key={i}
            href={part.replace(/^https?:\/\/[^/]+/, "")}
            className="font-semibold break-all text-accent"
          >
            {part}
          </a>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </p>
  );
}

export function DevMailbox() {
  const mail = useQuery({
    queryKey: ["dev", "mail"],
    queryFn: () => api<Mail[]>("/dev/mail"),
    refetchInterval: 3000,
  });

  return (
    <main className="mx-auto max-w-[760px] px-4 py-10">
      <h1 className="m-0 text-[26px] font-bold tracking-[-0.02em] text-heading-2">Dev inbox</h1>
      <p className="mt-2 mb-6 text-[13px] text-muted">
        Development only. Wayfar has no mail server yet, so emails are stored and shown here. This
        page refreshes every few seconds.
      </p>
      {mail.isError ? (
        <p role="alert" className="rounded-md bg-denied-bg px-3 py-2 text-[13px] text-denied">
          Can&apos;t reach the backend. Start it with{" "}
          <code>uv run uvicorn app.main:app --reload</code> in <code>backend/</code>.
        </p>
      ) : null}
      {mail.data?.length === 0 ? <p className="text-[13px] text-muted">No emails yet.</p> : null}
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {mail.data?.map((m) => (
          <li key={m.id} className="rounded-xl border border-border bg-surface p-4">
            <div className="flex flex-wrap justify-between gap-2 text-[12px] text-muted">
              <span>To {m.to}</span>
              <time dateTime={m.created_at}>{new Date(m.created_at).toLocaleString()}</time>
            </div>
            <h2 className="mt-1 mb-2 text-[15px] font-semibold text-ink">{m.subject}</h2>
            <Body text={m.body} />
          </li>
        ))}
      </ul>
    </main>
  );
}
