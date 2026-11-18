import type { NextRequest } from "next/server";

/**
 * The map's style, tiles, sprites and fonts, fetched from MapTiler with the key added here on
 * the server. The browser only ever sees /maptiler/... addresses: the key is never sent to it,
 * and links inside MapTiler's answers (style.json, tiles.json) are rewritten to come back here
 * with the key taken out.
 */

const KEY = process.env.MAPTILER_KEY;
const UPSTREAM = "https://api.maptiler.com/";
// only what the map needs: the streets style, its tiles, sprites (the style's own, or the shared
// sheets it points to under sprites/) and fonts
const ALLOWED = /^(maps\/streets-v2\/|sprites\/|tiles\/v3\/|tiles\/v3-openmaptiles\/|fonts\/)/;
const PREFIX = "/maptiler/";

/** MapTiler's links → ours, without the key. */
function rewrite(text: string, origin: string): string {
  return text
    .replaceAll(UPSTREAM, `${origin}${PREFIX}`)
    .replace(/([?&])key=[^&"'\s]*(&?)/g, (_, sep: string, more: string) => (more ? sep : ""));
}

export async function GET(request: NextRequest) {
  if (!KEY) return new Response("Maps aren't set up.", { status: 503 });
  // only this site's pages (a browser elsewhere can't use our quota through here)
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return new Response("Not allowed.", { status: 403 });
  }
  // the path as the browser sent it (glyph names keep their encoding, e.g. "Noto%20Sans,…")
  const path = request.nextUrl.pathname.slice(PREFIX.length);
  if (!ALLOWED.test(path) || path.includes("..")) {
    return new Response("Not found.", { status: 404 });
  }
  const query = new URLSearchParams(request.nextUrl.searchParams);
  query.delete("key");
  query.set("key", KEY);

  let upstream: Response;
  try {
    upstream = await fetch(`${UPSTREAM}${path}?${query}`, { cache: "no-store" });
  } catch {
    return new Response("The map provider didn't answer.", { status: 502 });
  }
  const type = upstream.headers.get("content-type") ?? "application/octet-stream";
  const headers = new Headers({
    "content-type": type,
    // tiles and fonts rarely change; the style and tile lists a little more often
    "cache-control": type.includes("json")
      ? "public, max-age=3600"
      : "public, max-age=86400, stale-while-revalidate=604800",
  });
  if (!upstream.ok) {
    // never pass MapTiler's error text on: it can name the key
    return new Response(null, { status: upstream.status, headers });
  }
  if (type.includes("json")) {
    return new Response(rewrite(await upstream.text(), request.nextUrl.origin), { headers });
  }
  return new Response(upstream.body, { headers });
}
