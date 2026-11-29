import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("the /monitoring tunnel", () => {
  const DSN = "https://pub@o1.ingest.de.sentry.io/42";
  const envelope = (dsn: string) => `${JSON.stringify({ dsn })}\n{"type":"event"}\n{}`;

  async function load() {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    const sent: { url: string; body: unknown }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      sent.push({ url, body: init.body });
      return new Response(null, { status: 200 });
    });
    const { POST } = await import("./route");
    return { POST, sent };
  }
  const post = (body: string, headers: Record<string, string> = {}) =>
    new Request("https://w.app/monitoring", { method: "POST", body, headers });

  it("passes our own project's reports on to Sentry", async () => {
    const { POST, sent } = await load();
    const res = await POST(post(envelope(DSN)));
    expect(res.status).toBe(200);
    expect(sent).toHaveLength(1);
    expect(sent[0].url).toBe("https://o1.ingest.de.sentry.io/api/42/envelope/");
  });

  it("refuses other projects, other sites and garbage", async () => {
    const { POST, sent } = await load();
    expect((await POST(post(envelope("https://k@evil.example/1")))).status).toBe(400);
    expect((await POST(post(envelope("https://k@o1.ingest.de.sentry.io/43")))).status).toBe(400);
    expect((await POST(post("not json"))).status).toBe(400);
    expect((await POST(post(envelope(DSN), { "sec-fetch-site": "cross-site" }))).status).toBe(403);
    expect((await POST(post("x".repeat(300 * 1024)))).status).toBe(413);
    expect(sent).toHaveLength(0);
  });
});
