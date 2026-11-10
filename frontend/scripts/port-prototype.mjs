/**
 * Ports design/wayfar-prototype.html into React components, 1:1.
 *
 *   node scripts/port-prototype.mjs
 *
 * Output (generated — do not edit by hand, re-run this script instead):
 *   src/widgets/prototype/screens/<Name>Screen.tsx   one component per prototype screen
 *   src/widgets/prototype/screens/registry.ts        slug → component, title, group, route
 *   src/widgets/prototype/screens/Chrome.tsx         account menu, cookie banner/modal, toast
 *   public/images/prototype/*                        images that were embedded as base64
 *
 * Markup and inline styles are copied as they are, so screens look exactly like the prototype.
 * "#slug" links become real routes (see ROUTES below and docs/PLAN.md).
 */
import { parse } from "parse5";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const SOURCE = resolve(root, "../design/wayfar-prototype.html");
const OUT = resolve(root, "src/widgets/prototype/screens");
const IMG_OUT = resolve(root, "public/images/prototype");

/** Sample ids used for dynamic routes until real data exists. */
export const SAMPLE = {
  tripId: "japan-trip",
  placeId: "teamlab-planets",
  docId: "passport",
  username: "ann",
  token: "demo",
};

/** slug → app route (pages from docs/PLAN.md). Everything else is shown at /preview/<slug>. */
const ROUTES = {
  welcome: "/",
  login: "/login",
  register: "/register",
  "travel-profile": "/register/travel-profile",
  "verify-email": "/verify-email",
  "forgot-password": "/forgot-password",
  "check-email": "/check-email",
  "new-password": "/reset-password",
  "session-expired": "/session-expired",
  "visa-check": "/visa-check",
  "entry-requirements": "/trips/[tripId]/entry-requirements",
  "my-trips": "/trips",
  "create-trip": "/trips/new",
  organize: "/trips/[tripId]/organize",
  itinerary: "/trips/[tripId]/plan",
  "place-details": "/places/[placeId]",
  travel: "/trips/[tripId]",
  "trip-documents": "/trips/[tripId]/documents",
  "document-preview": "/trips/[tripId]/documents/[docId]",
  "help-center": "/help",
  "about-wayfar": "/about",
  "privacy-policy": "/privacy",
  "terms-of-use": "/terms",
  "cookie-policy": "/cookies",
  "account-settings": "/settings",
  "language-region": "/settings/language",
  "trip-map": "/trips/[tripId]/map",
  packing: "/trips/[tripId]/packing",
  expenses: "/trips/[tripId]/expenses",
  "trip-notes": "/trips/[tripId]/notes",
  "share-trip": "/trips/[tripId]/share",
  "accept-invite": "/invite/[token]",
  "trip-settings": "/trips/[tripId]/settings",
  explore: "/explore",
  "following-feed": "/feed",
  saved: "/saved",
  search: "/search",
  "notification-center": "/notifications",
  "my-profile": "/u/me",
  "my-countries": "/u/me/countries",
  "my-lists": "/u/me/lists",
  traveller: "/u/[username]",
  followers: "/u/[username]/followers",
  "past-trip": "/u/[username]/trips/[tripId]",
};

const fillParams = (pattern) => pattern.replace(/\[(\w+)\]/g, (_, k) => SAMPLE[k]);
const hrefFor = (slug) => {
  if (slug === "not-found") return "/not-found";
  if (ROUTES[slug]) return fillParams(ROUTES[slug]);
  return `/preview/${slug}`;
};

const pascal = (slug) =>
  slug
    .split(/[^a-z0-9]+/i)
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1))
    .join("");

/* ---------------- HTML → JSX ---------------- */

const VOID = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "source",
  "track",
  "wbr",
]);
const NO_WS = new Set([
  "svg",
  "g",
  "defs",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "colgroup",
  "select",
  "ul",
  "ol",
]);
const BOOL = new Set([
  "hidden",
  "disabled",
  "required",
  "readonly",
  "multiple",
  "autofocus",
  "checked",
  "selected",
  "open",
  "novalidate",
  "inert",
]);
const ATTR = {
  class: "className",
  for: "htmlFor",
  tabindex: "tabIndex",
  readonly: "readOnly",
  maxlength: "maxLength",
  minlength: "minLength",
  autocomplete: "autoComplete",
  autofocus: "autoFocus",
  contenteditable: "contentEditable",
  spellcheck: "spellCheck",
  enterkeyhint: "enterKeyHint",
  inputmode: "inputMode",
  colspan: "colSpan",
  rowspan: "rowSpan",
  srcset: "srcSet",
  crossorigin: "crossOrigin",
  datetime: "dateTime",
  novalidate: "noValidate",
  referrerpolicy: "referrerPolicy",
  "xlink:href": "xlinkHref",
  "xml:space": "xmlSpace",
};

const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

/** Split a style attribute on ";" while respecting quotes and parentheses (data URIs, url(), etc.). */
function splitDecls(style) {
  const out = [];
  let depth = 0,
    quote = null,
    cur = "";
  for (const ch of style) {
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === ";" && depth === 0) {
      out.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  out.push(cur);
  return out.map((d) => d.trim()).filter(Boolean);
}

function styleToJsx(style) {
  const map = new Map();
  for (const decl of splitDecls(style)) {
    const i = decl.indexOf(":");
    if (i < 0) continue;
    const prop = decl.slice(0, i).trim();
    const value = decl.slice(i + 1).trim();
    let key;
    if (prop.startsWith("--")) key = prop;
    else if (prop.startsWith("-ms-")) key = camel(prop.slice(1));
    else if (prop.startsWith("-")) key = camel(prop.slice(1)).replace(/^./, (c) => c.toUpperCase());
    else key = camel(prop.toLowerCase());
    // a repeated property wins with its later value AND later position (shorthand/longhand order)
    map.delete(key);
    map.set(key, value);
  }
  const entries = [...map].map(
    ([k, v]) => `${/^[a-zA-Z]\w*$/.test(k) ? k : JSON.stringify(k)}: ${JSON.stringify(v)}`,
  );
  const hasCustom = [...map.keys()].some((k) => k.startsWith("--"));
  return `{{ ${entries.join(", ")} }${hasCustom ? " as CSSProperties" : ""}}`;
}

const attrValue = (v) => (/["&\\\n{}<>]/.test(v) ? `{${JSON.stringify(v)}}` : `"${v}"`);

const ctx = { usesLink: false, usesCss: false };

function convertAttrs(node, inSvg) {
  const out = [];
  const tag = node.tagName;
  let isSlugLink = false;
  for (const { name, value } of node.attrs) {
    if (/^on/i.test(name)) continue;
    // stray quotes in the source create junk attributes (";", "color:") that browsers ignore
    if (!/^[a-zA-Z_][-a-zA-Z0-9_.]*(:[a-zA-Z][-a-zA-Z0-9_.]*)?$/.test(name)) continue;
    if (name === "style") {
      const jsx = styleToJsx(value);
      if (jsx.includes("as CSSProperties")) ctx.usesCss = true;
      out.push(`style=${jsx}`);
      continue;
    }
    if (name === "data-img") {
      out.push(`data-img=${attrValue(value)}`);
      continue;
    }
    if (tag === "img" && name === "src" && node.attrs.some((a) => a.name === "data-img")) continue;
    if (
      tag === "a" &&
      name === "href" &&
      /^#[a-z0-9-]+$/.test(value) &&
      value !== "#cookie-preferences"
    ) {
      out.push(`href=${attrValue(hrefFor(value.slice(1)))}`);
      isSlugLink = true;
      continue;
    }
    if ((tag === "input" || tag === "textarea") && name === "value") {
      out.push(`defaultValue=${attrValue(value)}`);
      continue;
    }
    if (tag === "input" && name === "checked") {
      out.push(`defaultChecked`);
      continue;
    }
    if (BOOL.has(name) && (value === "" || value === name)) {
      out.push(ATTR[name] ?? name);
      continue;
    }
    if (name === "tabindex") {
      out.push(`tabIndex={${Number(value)}}`);
      continue;
    }
    let key = ATTR[name];
    if (!key) {
      if (name.startsWith("aria-") || name.startsWith("data-")) key = name;
      else if (name.includes("-") || (inSvg && name.includes(":")))
        key = camel(name.replace(":", "-"));
      else key = name;
    }
    out.push(`${key}=${attrValue(value)}`);
  }
  if (tag === "img" && node.attrs.some((a) => a.name === "data-img")) {
    const key = node.attrs.find((a) => a.name === "data-img").value;
    out.unshift(`src="${IMAGE_FILES[key]}"`);
  }
  return { attrs: out, isSlugLink };
}

const IMAGE_FILES = {};

function toJsx(node, depth, parentTag, inSvg) {
  const pad = "  ".repeat(depth);
  if (node.nodeName === "#comment") return "";
  if (node.nodeName === "#text") {
    const raw = node.value;
    if (!raw.trim()) {
      if (NO_WS.has(parentTag) || inSvg) return "";
      return `${pad}{" "}\n`;
    }
    const collapsed = raw.replace(/\s+/g, " ");
    return `${pad}{${JSON.stringify(collapsed)}}\n`;
  }
  if (!node.tagName) return "";
  const tag = node.tagName;
  if (tag === "script" || tag === "style") return "";
  const svg = inSvg || tag === "svg";
  const { attrs, isSlugLink } = convertAttrs(node, svg);
  const name = isSlugLink ? "Link" : tag;
  if (isSlugLink) {
    ctx.usesLink = true;
    attrs.push("prefetch={false}");
  }
  const open = `${pad}<${name}${attrs.length ? " " + attrs.join(" ") : ""}`;
  const kids = node.tagName === "template" ? node.content.childNodes : node.childNodes;
  if (VOID.has(tag) || !kids?.length) return `${open} />\n`;
  const inner = kids.map((k) => toJsx(k, depth + 1, tag, svg)).join("");
  if (!inner.trim()) return `${open} />\n`;
  return `${open}>\n${inner}${pad}</${name}>\n`;
}

/* ---------------- read + walk the prototype ---------------- */

const html = readFileSync(SOURCE, "utf-8");

// embedded images
const imgsMatch = html.match(/var IMGS = (\{[\s\S]*?\});/);
const IMGS = JSON.parse(imgsMatch[1]);
rmSync(IMG_OUT, { recursive: true, force: true });
mkdirSync(IMG_OUT, { recursive: true });
for (const [key, dataUri] of Object.entries(IMGS)) {
  const [, mime, b64] = dataUri.match(/^data:image\/(\w+);base64,(.*)$/);
  const ext = mime === "jpeg" ? "jpg" : mime;
  writeFileSync(resolve(IMG_OUT, `${key}.${ext}`), Buffer.from(b64, "base64"));
  IMAGE_FILES[key] = `/images/prototype/${key}.${ext}`;
}

const doc = parse(html);
const all = [];
(function walk(n) {
  all.push(n);
  (n.childNodes ?? []).forEach(walk);
})(doc);
const getAttr = (n, k) => n.attrs?.find((a) => a.name === k)?.value;

const sections = all.filter((n) => n.tagName === "section" && getAttr(n, "class") === "screen");

/* ---------------- agreed changes to the prototype ---------------- */

// Sidebar order: "My Trips" first, then "Trip Plan" (requested 2026-11-10).
let reordered = 0;
for (const nav of all.filter((n) => n.tagName === "nav" && getAttr(n, "aria-label") === "Main")) {
  const links = nav.childNodes.filter((c) => c.tagName === "a");
  const plan = links.find((a) => getAttr(a, "href") === "#create-trip");
  const trips = links.find((a) => getAttr(a, "href") === "#my-trips");
  if (!plan || !trips) continue;
  const kids = nav.childNodes;
  const i = kids.indexOf(plan);
  const j = kids.indexOf(trips);
  if (i < j) {
    [kids[i], kids[j]] = [kids[j], kids[i]];
    reordered++;
  }
}
console.log(`sidebar: "My Trips" moved first in ${reordered} screens`);

// groups from the prototype navigator
const groups = {};
for (const g of all.filter((n) => getAttr(n, "class") === "pm-group")) {
  const title = g.childNodes.find((c) => getAttr(c, "class") === "pm-h").childNodes[0].value;
  for (const a of g.childNodes.filter((c) => getAttr(c, "class") === "pm-link"))
    groups[getAttr(a, "data-slug")] = title;
}

function header() {
  const lines = [
    "// GENERATED by scripts/port-prototype.mjs from design/wayfar-prototype.html — do not edit by hand.",
  ];
  if (ctx.usesCss) lines.push('import type { CSSProperties } from "react";');
  if (ctx.usesLink) lines.push('import Link from "next/link";');
  return lines.join("\n") + "\n\n";
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const OLD_LOGO = /data:image\/svg\+xml,%3Csvg[^"]*?347EF1[^"]*?%3C\/svg%3E/g;
const registry = [];
for (const section of sections) {
  const slug = getAttr(section, "data-slug");
  if (slug === "welcome") continue; // the landing page is built by hand in widgets/landing
  const label = getAttr(section, "aria-label");
  ctx.usesLink = false;
  ctx.usesCss = false;
  const body = section.childNodes.map((k) => toJsx(k, 3, "section", false)).join("");
  const comp = `${pascal(slug)}Screen`;
  const file =
    header() +
    `/** Prototype screen "${label}" (#${slug}). */\n` +
    `export function ${comp}() {\n  return (\n    <section className="screen" data-slug="${slug}" aria-label=${attrValue(label)}>\n${body}    </section>\n  );\n}\n`;
  // the prototype inlines the old compass logo; every screen uses the current logo file instead
  writeFileSync(resolve(OUT, `${comp}.tsx`), file.replace(OLD_LOGO, "/wayfar-icon.svg"));
  registry.push({ slug, label, comp, group: groups[slug] ?? "Other", route: ROUTES[slug] ?? null });
}

// account menu, cookie banner/modal, toast
ctx.usesLink = false;
ctx.usesCss = false;
const chromeIds = ["acct-menu", "cookie-banner", "cookie-modal"];
const chromeJsx = chromeIds
  .map((id) =>
    toJsx(
      all.find((n) => getAttr(n, "id") === id),
      3,
      "div",
      false,
    ),
  )
  .join("");
writeFileSync(
  resolve(OUT, "Chrome.tsx"),
  header() +
    "/** Account menu, cookie consent and toast from the prototype; driven by PrototypeRuntime. */\n" +
    'export function PrototypeChrome() {\n  return (\n    <div className="proto-chrome">\n' +
    chromeJsx +
    '      <div className="pm-toast" id="pm-toast" role="status" hidden />\n    </div>\n  );\n}\n',
);

registry.sort((a, b) => a.slug.localeCompare(b.slug));
writeFileSync(
  resolve(OUT, "registry.ts"),
  "// GENERATED by scripts/port-prototype.mjs — do not edit by hand.\n" +
    'import type { ComponentType } from "react";\n' +
    registry.map((r) => `import { ${r.comp} } from "./${r.comp}";`).join("\n") +
    "\n\nexport interface PrototypeScreen {\n  slug: string;\n  title: string;\n  group: string;\n  /** App route pattern, or null when the screen is only shown at /preview/<slug>. */\n  route: string | null;\n  Component: ComponentType;\n}\n\n" +
    `export const SAMPLE_PARAMS = ${JSON.stringify(SAMPLE)} as const;\n\n` +
    "export const prototypeScreens: PrototypeScreen[] = [\n" +
    registry
      .map(
        (r) =>
          `  { slug: ${JSON.stringify(r.slug)}, title: ${JSON.stringify(r.label)}, group: ${JSON.stringify(r.group)}, route: ${JSON.stringify(r.route)}, Component: ${r.comp} },`,
      )
      .join("\n") +
    "\n];\n\n" +
    registry.map((r) => `export { ${r.comp} };`).join("\n") +
    "\n",
);

console.log(`Ported ${registry.length} screens, ${Object.keys(IMAGE_FILES).length} images.`);
