/**
 * Copies the flags of every country in data/wayfar-visa.json into public/flags/<ISO2>.svg.
 *   node scripts/copy-flags.mjs
 * Source: country-flag-icons (MIT), 3:2 versions.
 */
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const pkg = dirname(require.resolve("country-flag-icons/package.json"));
const data = JSON.parse(readFileSync(resolve(root, "../data/wayfar-visa.json"), "utf-8"));
const out = resolve(root, "public/flags");
mkdirSync(out, { recursive: true });
const codes = Object.keys(data.countries);
for (const code of codes)
  copyFileSync(resolve(pkg, "3x2", `${code}.svg`), resolve(out, `${code}.svg`));
copyFileSync(resolve(pkg, "LICENSE"), resolve(out, "LICENSE"));
console.log(`copied ${codes.length} flags`);
