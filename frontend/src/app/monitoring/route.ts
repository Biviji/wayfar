/**
 * The browser's error reports, passed on to Sentry from here (the `tunnel` in
 * instrumentation-client.ts): Sentry sees this server, not the visitor's address, and blockers
 * of third-party trackers don't drop them. Only reports for our own project are passed on, so
 * nobody can use this as a relay to another one.
 */

const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;
const MAX_BYTES = 256 * 1024;

function target(dsn: string): { host: string; project: string; url: string } | null {
  try {
    const u = new URL(dsn);
    const project = u.pathname.split("/").filter(Boolean).pop();
    if (!project) return null;
    const base = u.pathname.slice(0, u.pathname.lastIndexOf("/"));
    return {
      host: u.host,
      project,
      url: `${u.protocol}//${u.host}${base}/api/${project}/envelope/`,
    };
  } catch {
    return null;
  }
}

const OURS = DSN ? target(DSN) : null;

export async function POST(request: Request) {
  if (!OURS) return new Response(null, { status: 404 });
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return new Response(null, { status: 403 });
  }
  const body = await request.arrayBuffer();
  if (body.byteLength > MAX_BYTES) return new Response(null, { status: 413 });

  // an envelope starts with a JSON line that names the DSN it's for
  const text = new TextDecoder().decode(body);
  const firstLine = text.slice(0, text.indexOf("\n") >>> 0);
  let header: { dsn?: unknown };
  try {
    header = JSON.parse(firstLine) as { dsn?: unknown };
  } catch {
    return new Response(null, { status: 400 });
  }
  const theirs = typeof header.dsn === "string" ? target(header.dsn) : null;
  if (!theirs || theirs.host !== OURS.host || theirs.project !== OURS.project) {
    return new Response(null, { status: 400 });
  }

  try {
    const res = await fetch(OURS.url, {
      method: "POST",
      body,
      headers: { "Content-Type": "application/x-sentry-envelope" },
      signal: AbortSignal.timeout(5000),
    });
    return new Response(null, { status: res.ok ? 200 : 502 });
  } catch {
    return new Response(null, { status: 502 });
  }
}
